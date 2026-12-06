import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { buildGroundedAiContext } from '@/analytics/aiContextBuilder';
import { DEFAULT_CLV_ASSUMPTIONS } from '@/analytics/calculators';
import { ExplainabilityCard } from '@/components/ai/ExplainabilityCard';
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

    fireEvent.click(screen.getByText('Would you like a quarterly breakdown?'));
    expect(onClarify).toHaveBeenCalledWith('Would you like a quarterly breakdown?');
  });
});
