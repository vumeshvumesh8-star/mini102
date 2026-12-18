import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { buildGroundedAiContext } from '@/analytics/aiContextBuilder';
import { DEFAULT_CLV_ASSUMPTIONS } from '@/analytics/calculators';
import { ExplainabilityCard } from '@/components/ai/ExplainabilityCard';
import { buildSpokenAiText, buildSpokenLookupText } from '@/hooks/useSpeechOutput';
import { DEMO_BUSINESS_DATASETS } from '@/tests/fixtures/sampleDatasets';
import { askAiAssistant, parseExplainableAiResponse } from '@/services/aiService';

function collectSourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      files.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry) && !entry.includes('.test.')) {
      files.push(full);
    }
  }
  return files;
}

describe('Stage 10: Grounded AI Context & Security Hygiene', () => {
  it('packages verified metrics, product margins, period comparison, and hypothetical +5% price simulation', () => {
    const ctx = buildGroundedAiContext(
      DEMO_BUSINESS_DATASETS,
      { preset: 'all', startDate: '', endDate: '' },
      { businessName: 'Oakwood Demo', industry: 'Coffee', currency: 'USD' },
      DEFAULT_CLV_ASSUMPTIONS,
      'What happens if I increase the selling price by 5%?',
      true
    );

    expect(ctx.isDemoData).toBe(true);
    expect(ctx.computedMetrics).toHaveLength(25);
    expect(ctx.topProductsByRevenue.length).toBeGreaterThan(0);
    expect(ctx.lowestMarginProducts.length).toBeGreaterThan(0);
    expect(ctx.latestVsPriorPeriod).not.toBeNull();
    expect(ctx.forecastSummary).not.toBeNull();
    expect(ctx.hypotheticalSimulation).not.toBeNull();
    expect(ctx.hypotheticalSimulation?.assumptionDescription).toContain('+5%');
  });

  it('never exposes LLM API keys or Supabase service-role secrets in client source files', () => {
    const srcFiles = collectSourceFiles(join(process.cwd(), 'src'));
    for (const file of srcFiles) {
      const content = readFileSync(file, 'utf-8');
      expect(content).not.toContain('VITE_LLM_API_KEY');
      expect(content).not.toContain('VITE_OPENAI_API_KEY');
      expect(content).not.toContain('VITE_GEMINI_API_KEY');
      expect(content).not.toContain('SERVICE_ROLE');
    }
  });
});

describe('Stage 10: Honest Error Handling & Structured Response Parsing', () => {
  it('refuses to simulate AI output when Supabase is unconfigured', async () => {
    const ctx = buildGroundedAiContext(
      DEMO_BUSINESS_DATASETS,
      { preset: 'all', startDate: '', endDate: '' },
      { businessName: 'Oakwood Demo', industry: 'Coffee', currency: 'USD' },
      DEFAULT_CLV_ASSUMPTIONS,
      'What is my total revenue?',
      true
    );

    const res = await askAiAssistant(
      { question: 'What is my total revenue?', history: [], context: ctx },
      null
    );
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errorCode).toBe('SUPABASE_NOT_CONFIGURED');
      expect(res.errorMessage).toContain('No simulated AI response');
    }
  });

  it('returns LLM_NOT_CONFIGURED when Edge Function reports missing server API key', async () => {
    const ctx = buildGroundedAiContext(
      DEMO_BUSINESS_DATASETS,
      { preset: 'all', startDate: '', endDate: '' },
      { businessName: 'Oakwood Demo', industry: 'Coffee', currency: 'USD' },
      DEFAULT_CLV_ASSUMPTIONS,
      'What is my EBITDA?',
      true
    );

    const mockClient = {
      functions: {
        invoke: vi.fn(async () => ({
          data: { code: 'LLM_NOT_CONFIGURED', error: 'No LLM API key is configured on the server.' },
          error: null,
        })),
      },
    } as unknown as SupabaseClient;

    const res = await askAiAssistant(
      { question: 'What is my EBITDA?', history: [], context: ctx },
      mockClient
    );
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errorCode).toBe('LLM_NOT_CONFIGURED');
    }
  });

  it('surfaces GEMINI_HIGH_DEMAND cleanly on HTTP 503 high-demand error instead of LLM_NOT_CONFIGURED', async () => {
    const ctx = buildGroundedAiContext(
      DEMO_BUSINESS_DATASETS,
      { preset: 'all', startDate: '', endDate: '' },
      { businessName: 'Oakwood Demo', industry: 'Coffee', currency: 'USD' },
      DEFAULT_CLV_ASSUMPTIONS,
      'What is my total revenue?',
      true
    );

    const mockClient = {
      functions: {
        invoke: vi.fn(async () => ({
          data: null,
          error: {
            message: 'Edge Function returned a non-2xx status code',
            context: {
              status: 503,
              json: async () => ({
                code: 'GEMINI_HIGH_DEMAND',
                error:
                  'Google Gemini is temporarily experiencing high demand (503). Please wait a few seconds and try again.',
              }),
            },
          },
        })),
      },
    } as unknown as SupabaseClient;

    const res = await askAiAssistant(
      { question: 'What is my total revenue?', history: [], context: ctx },
      mockClient,
      { maxRetries: 2, baseDelayMs: 5 }
    );
    expect(mockClient.functions.invoke).toHaveBeenCalledTimes(3);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errorCode).toBe('GEMINI_HIGH_DEMAND');
      expect(res.errorMessage).toContain('high demand');
    }
  });

  it('automatically retries temporary 503 high-demand errors and succeeds when Gemini recovers or falls back', async () => {
    const ctx = buildGroundedAiContext(
      DEMO_BUSINESS_DATASETS,
      { preset: 'all', startDate: '', endDate: '' },
      { businessName: 'Oakwood Demo', industry: 'Coffee', currency: 'USD' },
      DEFAULT_CLV_ASSUMPTIONS,
      'What is my EBITDA and sales growth?',
      true
    );

    const invokeMock = vi
      .fn()
      .mockResolvedValueOnce({
        data: null,
        error: {
          message: 'Edge Function returned a non-2xx status code',
          context: {
            status: 503,
            json: async () => ({
              code: 'GEMINI_HIGH_DEMAND',
              error: 'Google Gemini is temporarily experiencing high demand (503).',
            }),
          },
        },
      })
      .mockResolvedValueOnce({
        data: null,
        error: {
          message: 'Edge Function returned a non-2xx status code',
          context: {
            status: 503,
            json: async () => ({
              code: 'GEMINI_HIGH_DEMAND',
              error: 'Google Gemini is temporarily experiencing high demand (503).',
            }),
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          directAnswer: 'EBITDA is $14,200 and sales growth is +12.4% based on verified statements.',
          statementType: 'fact',
          clarifyingQuestions: [],
          reasoningSteps: ['Verified EBITDA and MoM sales growth from grounded dataset context.'],
          evidence: [
            {
              metricName: 'EBITDA',
              value: '$14,200',
              comparisonPeriod: 'Active scope',
              sourceDataset: 'Oakwood Artisanal Goods (Demo Sample Data)',
              kind: 'actual',
            },
          ],
          recommendations: [],
          dataLimitations: [],
          providerMetadata: {
            provider: 'gemini',
            model: 'gemini-3.8-flash',
            fallbackUsed: true,
          },
        },
        error: null,
      });

    const mockClient = {
      functions: { invoke: invokeMock },
    } as unknown as SupabaseClient;

    const res = await askAiAssistant(
      { question: 'What is my EBITDA and sales growth?', history: [], context: ctx },
      mockClient,
      { maxRetries: 2, baseDelayMs: 5 }
    );

    expect(invokeMock).toHaveBeenCalledTimes(3);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.response.directAnswer).toContain('EBITDA');
      expect(res.response.providerMetadata?.fallbackUsed).toBe(true);
      expect(res.response.providerMetadata?.model).toBe('gemini-3.8-flash');
    }
  });

  it('does not retry non-transient errors such as LLM_NOT_CONFIGURED', async () => {
    const ctx = buildGroundedAiContext(
      DEMO_BUSINESS_DATASETS,
      { preset: 'all', startDate: '', endDate: '' },
      { businessName: 'Oakwood Demo', industry: 'Coffee', currency: 'USD' },
      DEFAULT_CLV_ASSUMPTIONS,
      'What is my total revenue?',
      true
    );

    const invokeMock = vi.fn(async () => ({
      data: null,
      error: {
        message: 'Edge Function returned a non-2xx status code',
        context: {
          status: 503,
          json: async () => ({
            code: 'LLM_NOT_CONFIGURED',
            error: 'No Gemini/LLM API key is configured on the server.',
          }),
        },
      },
    }));

    const mockClient = {
      functions: { invoke: invokeMock },
    } as unknown as SupabaseClient;

    const res = await askAiAssistant(
      { question: 'What is my total revenue?', history: [], context: ctx },
      mockClient,
      { maxRetries: 2, baseDelayMs: 5 }
    );

    expect(invokeMock).toHaveBeenCalledTimes(1);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errorCode).toBe('LLM_NOT_CONFIGURED');
    }
  });

  it('configures server-side Gemini exponential backoff, fallback models, and fail-fast auth checks', () => {
    const providersSrc = readFileSync(
      join(process.cwd(), 'supabase', 'functions', 'ai-assistant', 'providers.ts'),
      'utf8'
    );
    const indexSrc = readFileSync(
      join(process.cwd(), 'supabase', 'functions', 'ai-assistant', 'index.ts'),
      'utf8'
    );

    expect(providersSrc).toContain('RETRYABLE_GEMINI_STATUSES = new Set([408, 429, 500, 502, 503, 504])');
    expect(providersSrc).toContain('2 ** attempt');
    expect(providersSrc).toContain('FALLBACK_GEMINI_MODELS');
    expect(providersSrc).toContain('fallbackUsed: mIdx > 0');
    expect(providersSrc).toContain('res.status === 401 || res.status === 403');
    expect(indexSrc).toContain('LLM_FALLBACK_MODEL');
  });

  it('parses and renders structured explainability evidence, reasoning, and 6-part recommendations', async () => {
    const mockPayload = {
      directAnswer: 'Your total revenue in Oakwood Artisanal Goods is $52,410 across Dec 25 – Nov 26.',
      statementType: 'fact' as const,
      clarifyingQuestions: [],
      reasoningSteps: ['Read pre-computed Revenue metric from Oakwood Income Statements.'],
      evidence: [
        {
          metricName: 'Revenue',
          value: '$52,410',
          comparisonPeriod: '2025-12-01 → 2026-11-30',
          sourceDataset: 'Oakwood Artisanal Goods (Demo Sample Data)',
          kind: 'actual' as const,
        },
      ],
      recommendations: [
        {
          observedIssue: 'Precision Burr Grinder shows thinner margin than Specialty Coffee.',
          supportingMetric: 'Gross Profit Margin: 44.0%',
          periodEvidence: '2025-12-01 → 2026-11-30 product breakdown',
          possibleExplanation: 'Higher unit COGS ratio relative to selling price.',
          suggestedAction: 'Evaluate supplier negotiation or a modest 5% price test in What-If.',
          assumptionsAndLimitations: 'Assumes demand elasticity remains stable.',
        },
      ],
      dataLimitations: ['Demo Sample Data active.'],
      providerMetadata: { provider: 'gemini', model: 'gemini-2.5-flash' },
    };

    const parsed = parseExplainableAiResponse(mockPayload);
    expect(parsed).not.toBeNull();

    const onClarify = vi.fn();
    render(
      <ExplainabilityCard
        payload={{
          ...parsed!,
          clarifyingQuestions: ['Would you like a quarterly breakdown?'],
        }}
        onSelectClarification={onClarify}
      />
    );

    expect(screen.getByText('Verified Fact')).toBeTruthy();
    expect(screen.getByText('Observed Issue:')).toBeTruthy();
    expect(screen.getByText('Supporting Metric:')).toBeTruthy();
    expect(screen.getByText('Period Evidence:')).toBeTruthy();
    expect(screen.getByText('Possible Explanation:')).toBeTruthy();
    expect(screen.getByText('Suggested Action:')).toBeTruthy();
    expect(screen.getByText('Assumptions & Limitations:')).toBeTruthy();
    expect(screen.queryByText(/Data Limitations:/i)).toBeNull();

    fireEvent.click(screen.getByText('Would you like a quarterly breakdown?'));
    expect(onClarify).toHaveBeenCalledWith('Would you like a quarterly breakdown?');
  });

  it('supports AI voice message formatting and Listen/Stop controls on ExplainabilityCard', () => {
    const mockPayload = parseExplainableAiResponse({
      directAnswer: 'Total revenue reached $52,410 across the active period.',
      statementType: 'fact',
      clarifyingQuestions: [],
      reasoningSteps: ['Summed verified revenue entries.'],
      evidence: [
        {
          metricName: 'Revenue',
          value: '$52,410',
          comparisonPeriod: '2025-12-01 → 2026-11-30',
          sourceDataset: 'Oakwood Sales',
          kind: 'actual',
        },
      ],
      recommendations: [
        {
          observedIssue: 'Operating margin dipped in Feb.',
          supportingMetric: 'Net Margin: 14.5%',
          periodEvidence: '2026-02',
          possibleExplanation: 'Higher fulfillment spend.',
          suggestedAction: 'Review supplier freight rates.',
          assumptionsAndLimitations: 'Assumes flat order mix.',
        },
      ],
      dataLimitations: [],
    })!;

    const spokenAi = buildSpokenAiText(mockPayload);
    expect(spokenAi).toContain('Total revenue reached $52,410');
    expect(spokenAi).toContain('Revenue is $52,410');
    expect(spokenAi).toContain('Review supplier freight rates');

    const spokenLookup = buildSpokenLookupText({
      summary: 'Verified metrics from "Sales" (2026-01-01 → 2026-03-31).',
      entries: [{ label: 'Revenue', value: '₹11,000', detail: '3 months' }],
      sourceDataset: 'Sales',
      period: '2026-01-01 → 2026-03-31',
    });
    expect(spokenLookup).toContain('to 2026-03-31');
    expect(spokenLookup).toContain('Revenue is ₹11,000');

    const onToggleSpeak = vi.fn();
    const { rerender } = render(
      <ExplainabilityCard
        payload={mockPayload}
        isSpeaking={false}
        onToggleSpeak={onToggleSpeak}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Play voice answer/i }));
    expect(onToggleSpeak).toHaveBeenCalledTimes(1);

    rerender(
      <ExplainabilityCard
        payload={mockPayload}
        isSpeaking={true}
        onToggleSpeak={onToggleSpeak}
      />
    );
    expect(screen.getByRole('button', { name: /Stop voice answer/i })).toBeTruthy();
  });
});
