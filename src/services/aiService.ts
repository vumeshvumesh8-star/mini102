import { METRIC_CATALOG } from '@/analytics/metricCatalog';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { sanitizePublicErrorMessage } from '@/lib/security/errorSanitizer';
import { supabase as defaultSupabaseClient } from '@/lib/supabase';
import { sanitizePlainText } from '@/validation/inputSanitizer';
import type {
  AiChatMessage,
  AiConversationThread,
  DeterministicLookupEntry,
  DeterministicLookupResult,
  ExplainableAiResponse,
  GroundedAiContext,
} from '@/types/ai';
import type { DbAiConversationRow, DbAiMessageRow } from '@/types/database';

const evidenceSchema = z.object({
  metricName: z.string(),
  value: z.string(),
  comparisonPeriod: z.string(),
  sourceDataset: z.string(),
  kind: z.enum(['actual', 'estimate', 'forecast', 'hypothetical']).default('actual'),
});

const recommendationSchema = z.object({
  observedIssue: z.string(),
  supportingMetric: z.string(),
  periodEvidence: z.string(),
  possibleExplanation: z.string(),
  suggestedAction: z.string(),
  assumptionsAndLimitations: z.string(),
});

const explainableResponseSchema = z.object({
  directAnswer: z.string().min(1),
  statementType: z
    .enum([
      'fact',
      'estimate',
      'forecast',
      'hypothetical',
      'clarification_needed',
      'insufficient_data',
    ])
    .default('fact'),
  clarifyingQuestions: z.array(z.string()).default([]),
  reasoningSteps: z.array(z.string()).default([]),
  evidence: z.array(evidenceSchema).default([]),
  recommendations: z.array(recommendationSchema).default([]),
  dataLimitations: z.array(z.string()).default([]),
  providerMetadata: z
    .object({
      provider: z.string().optional(),
      model: z.string().optional(),
    })
    .optional(),
});

export function parseExplainableAiResponse(raw: unknown): ExplainableAiResponse | null {
  const parsed = explainableResponseSchema.safeParse(raw);
  if (!parsed.success) return null;
  return parsed.data;
}

export type AskAiResult =
  | { ok: true; response: ExplainableAiResponse }
  | { ok: false; errorCode: string; errorMessage: string };

export function createLocalAiMessage(
  partial: Omit<AiChatMessage, 'id' | 'timestamp'>
): AiChatMessage {
  return {
    ...partial,
    id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Builds a strictly deterministic, non-LLM metric readout from already computed
 * KPIs, product performance, period comparisons, alerts, and What-If simulations.
 * When no dataset is loaded yet, explains requested KPI formulas from METRIC_CATALOG.
 * Never claims or pretends an LLM generated this response.
 */
export function buildDeterministicMetricLookup(
  question: string,
  context: GroundedAiContext
): DeterministicLookupResult {
  const q = question.toLowerCase();
  const entries: DeterministicLookupEntry[] = [];
  const addedKeys = new Set<string>();

  if (context.computedMetrics.length === 0 && context.missingMetrics.length === 0) {
    const matchedDefs = METRIC_CATALOG.filter((def) => {
      const words = def.name.toLowerCase().split(/\s+/);
      return q.includes(def.name.toLowerCase()) || words.some((w) => w.length >= 4 && q.includes(w));
    }).slice(0, 4);

    for (const def of matchedDefs) {
      entries.push({
        label: def.name,
        value: 'Upload CSV Required',
        detail: `Formula: ${def.formula} • Required inputs: ${def.requiredFields.join(', ')}`,
        kind: 'catalog',
      });
    }

    return {
      summary:
        entries.length > 0
          ? 'No business CSV dataset is uploaded yet. Showing verified formula definitions from the 25-metric catalog:'
          : 'No business CSV dataset is uploaded yet. Upload a CSV in Data Management so the engine can compute your KPIs.',
      entries,
      sourceDataset: context.sourceDatasetName,
      period: context.calculationPeriod,
    };
  }

  const pushMetricById = (metricId: string) => {
    if (addedKeys.has(`m:${metricId}`)) return;
    const computed = context.computedMetrics.find((m) => m.id === metricId);
    if (computed) {
      addedKeys.add(`m:${metricId}`);
      entries.push({
        label: computed.name,
        value: computed.value,
        detail: `${computed.formula} (${computed.deltaPct})`,
        kind: computed.kind,
      });
      return;
    }
    const missing = context.missingMetrics.find(
      (m) => m.name.toLowerCase().replace(/[^a-z0-9]+/g, '_') === metricId
    );
    if (missing) {
      addedKeys.add(`m:${metricId}`);
      entries.push({
        label: missing.name,
        value: 'Unavailable',
        detail: missing.reason,
        kind: 'missing',
      });
    }
  };

  const asksSummary =
    /(summar|overview|explain|performance|health|overall|ಸಾರಾಂಶ|ವಿವರಿಸಿ|सारांश|சுருக்கம்|సారాంశం|resumen|résumé)/i.test(
      q
    );
  const asksLowestMargin =
    /(lowest|worst|weakest|thin|bottom|ಕಡಿಮೆ ಲಾಭ|सबसे कम)/i.test(q) &&
    /(margin|product|ಉತ್ಪನ್ನ|उत्पाद|பொருள்|ఉత్పత్తి)/i.test(q);
  const asksHighestProduct =
    /(highest|top|best|most|ಅತಿ ಹೆಚ್ಚು|सबसे अधिक|அதிக)/i.test(q) &&
    /(product|revenue|sales|ಉತ್ಪನ್ನ|उत्पाद|பொருள்|ఉత్పత్తి|producto|produit)/i.test(q);
  const asksProduct =
    /(product|item|sku|ಉತ್ಪನ್ನ|उत्पाद|பொருள்|ఉత్పత్తి|producto|produit)/i.test(q);
  const asksDecreaseOrCompare =
    /(decrease|drop|decline|compare|month|last|why|trend|ಕಡಿಮೆ|ಹೋಲಿಕೆ|ಏಕೆ|क्यों|तुलना|குறை|ஒப்பீ|తగ్గి|disminuy|baissé|pourquoi)/i.test(
      q
    );
  const asksRiskOrAttention =
    /(risk|alert|attention|issue|warning|problem|ಅಪಾಯ|ಗಮನ|जोखिम|ஆபத்து|ప్రమాదం|riesgo|risque)/i.test(
      q
    );

  if (/(revenue|sales|income|ಆದಾಯ|ರಾಜಸ್ವ|राजस्व|வருவாய்|ఆదాయం|ingresos|revenu|chiffre)/i.test(q)) {
    pushMetricById('revenue');
    pushMetricById('sales_growth_rate');
    pushMetricById('average_order_value');
  }

  if (/(ebitda|ebit|operating profit)/i.test(q)) {
    pushMetricById('ebitda');
    pushMetricById('ebitda_margin');
    pushMetricById('operating_profit');
  }

  if (/(profit|margin|net|gross|ಲಾಭ|लाभ|லாப|లాభం|beneficio|marge|bénéfice)/i.test(q)) {
    pushMetricById('gross_profit');
    pushMetricById('gross_profit_margin');
    pushMetricById('net_profit');
    pushMetricById('net_profit_margin');
  }

  if (asksLowestMargin && context.lowestMarginProducts.length > 0) {
    for (const p of context.lowestMarginProducts.slice(0, 3)) {
      entries.push({
        label: `Lowest Margin: ${p.productName}`,
        value: `${p.marginPct.toFixed(1)}% margin`,
        detail: `Revenue: ${p.revenue}`,
        kind: 'actual',
      });
    }
  } else if ((asksHighestProduct || asksProduct) && context.topProductsByRevenue.length > 0) {
    for (const p of context.topProductsByRevenue.slice(0, 3)) {
      entries.push({
        label: `Top Product: ${p.productName}`,
        value: p.revenue,
        detail: `Gross Margin: ${p.marginPct.toFixed(1)}%`,
        kind: 'actual',
      });
    }
  }

  if (asksDecreaseOrCompare && context.latestVsPriorPeriod) {
    const cmp = context.latestVsPriorPeriod;
    entries.push({
      label: `Period Change (${cmp.priorLabel} → ${cmp.latestLabel})`,
      value: `${cmp.latestRevenue} (${cmp.revenueDeltaPct})`,
      detail: `Prior: ${cmp.priorRevenue} | Latest Net Profit: ${cmp.latestNetProfit} (Prior: ${cmp.priorNetProfit})`,
      kind: 'actual',
    });
  }

  if (context.hypotheticalSimulation) {
    const sim = context.hypotheticalSimulation;
    entries.push({
      label: `What-If (${sim.assumptionDescription})`,
      value: sim.projectedRevenue,
      detail: `Projected GP: ${sim.projectedGrossProfit} • Operating Profit: ${sim.projectedOperatingProfit} • Margin: ${sim.projectedGrossMargin}`,
      kind: 'hypothetical',
    });
  }

  if (
    /(forecast|next|predict|ಮುನ್ಸೂಚನೆ|भविष्य|முன்கணிப்பு|అంచనా|prédict)/i.test(q) &&
    context.forecastSummary
  ) {
    const fc = context.forecastSummary;
    entries.push({
      label: `Forecast (${fc.modelUsed})`,
      value: fc.nextPeriodEstimate,
      detail: `Holdout MAE: ${fc.holdoutMae} • RMSE: ${fc.holdoutRmse}`,
      kind: 'forecast',
    });
  }

  if (asksRiskOrAttention || asksDecreaseOrCompare || asksSummary) {
    for (const alert of context.performanceAlerts.slice(0, 3)) {
      entries.push({
        label: `Alert (${alert.severity}): ${alert.metricName}`,
        value: alert.observedValue,
        detail: `${alert.reason} (${alert.timePeriod})`,
        kind: 'estimate',
      });
    }
    if (asksRiskOrAttention && context.missingMetrics.length > 0) {
      entries.push({
        label: `Unavailable Metrics (${context.missingMetrics.length})`,
        value: context.missingMetrics
          .slice(0, 2)
          .map((m) => m.name)
          .join(', '),
        detail: context.missingMetrics[0].reason,
        kind: 'missing',
      });
    }
  }

  if (asksSummary || entries.length === 0) {
    pushMetricById('revenue');
    pushMetricById('gross_profit');
    pushMetricById('gross_profit_margin');
    pushMetricById('net_profit');
    pushMetricById('ebitda');
    if (context.topProductsByRevenue[0] && entries.length < 6) {
      const top = context.topProductsByRevenue[0];
      entries.push({
        label: `Top Product: ${top.productName}`,
        value: top.revenue,
        detail: `Gross Margin: ${top.marginPct.toFixed(1)}%`,
        kind: 'actual',
      });
    }
  }

  const deduped = entries.filter(
    (entry, idx, arr) =>
      arr.findIndex((other) => other.label === entry.label && other.value === entry.value) === idx
  );

  const summary =
    deduped.length > 0
      ? `Verified calculations from "${context.sourceDatasetName}" (${context.calculationPeriod}): ${deduped
          .slice(0, 2)
          .map((e) => `${e.label} = ${e.value}`)
          .join(' • ')}.`
      : `No computed metrics are currently available in "${context.sourceDatasetName}".`;

  return {
    summary,
    entries: deduped.slice(0, 6),
    sourceDataset: context.sourceDatasetName,
    period: context.calculationPeriod,
  };
}

/**
 * Calls the secure server-side Supabase Edge Function `ai-assistant`.
 * Never reads or stores LLM API keys in client code, and never fakes responses
 * when the backend or LLM secret is unconfigured.
 */
export async function askAiAssistant(
  params: {
    question: string;
    history: Array<{ role: 'user' | 'assistant'; content: string }>;
    context: GroundedAiContext;
  },
  client: SupabaseClient | null = defaultSupabaseClient
): Promise<AskAiResult> {
  if (!client) {
    return {
      ok: false,
      errorCode: 'SUPABASE_NOT_CONFIGURED',
      errorMessage:
        'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env and deploy the `ai-assistant` Edge Function with a server-side LLM_API_KEY secret. No simulated AI response was generated.',
    };
  }

  try {
    const cleanQuestion = sanitizePlainText(params.question, 1500);
    if (!cleanQuestion) {
      return {
        ok: false,
        errorCode: 'INVALID_REQUEST',
        errorMessage: 'Please enter a valid business question before sending.',
      };
    }

    // Check active user JWT session when real Auth client is present
    if (typeof client.auth?.getSession === 'function') {
      const { data: sessionData } = await client.auth.getSession();
      if (!sessionData?.session) {
        return {
          ok: false,
          errorCode: 'AUTH_REQUIRED_FOR_AI',
          errorMessage:
            'Live LLM narrative responses require signing in with Supabase Auth (and deploying the `ai-assistant` Edge Function). Showing verified local metric calculations below without simulating an LLM.',
        };
      }
    }

    const { data, error } = await client.functions.invoke<Record<string, unknown>>(
      'ai-assistant',
      {
        body: {
          question: cleanQuestion,
          history: params.history.slice(-8),
          context: params.context,
        },
      }
    );

    if (error) {
      const errObj = error as { context?: { status?: number }; message?: string };
      const status = errObj.context?.status;
      const rawMsg = errObj.message ?? '';

      if (status === 404 || /not found|Requested function/i.test(rawMsg)) {
        return {
          ok: false,
          errorCode: 'EDGE_FUNCTION_NOT_DEPLOYED',
          errorMessage:
            'The `ai-assistant` Supabase Edge Function is not deployed on this project yet (404). Deploy `supabase/functions/ai-assistant` and set server secret `LLM_API_KEY` for live LLM answers. Showing verified local metric calculations below.',
        };
      }
      if (status === 503) {
        return {
          ok: false,
          errorCode: 'LLM_NOT_CONFIGURED',
          errorMessage:
            'No server-side `LLM_API_KEY` secret is configured on the `ai-assistant` Edge Function. Showing verified local metric calculations below.',
        };
      }
      if (status === 401) {
        return {
          ok: false,
          errorCode: 'UNAUTHORIZED',
          errorMessage:
            'Supabase authentication session was rejected by the AI Edge Function. Please sign in again.',
        };
      }
      if (/Failed to send a request/i.test(rawMsg)) {
        return {
          ok: false,
          errorCode: 'EDGE_FUNCTION_UNREACHABLE',
          errorMessage:
            'Could not reach the `ai-assistant` Edge Function (ensure it is deployed to Supabase and `LLM_API_KEY` is configured). Showing verified local metric calculations below.',
        };
      }

      return {
        ok: false,
        errorCode: 'EDGE_FUNCTION_ERROR',
        errorMessage: sanitizePublicErrorMessage(
          rawMsg,
          'The `ai-assistant` Edge Function is unavailable. Ensure it is deployed and LLM_API_KEY is configured in Supabase Edge Function secrets.'
        ),
      };
    }

    if (data && typeof data.error === 'string') {
      return {
        ok: false,
        errorCode: typeof data.code === 'string' ? data.code : 'LLM_ERROR',
        errorMessage: sanitizePublicErrorMessage(data.error),
      };
    }

    const parsed = parseExplainableAiResponse(data);
    if (!parsed) {
      return {
        ok: false,
        errorCode: 'INVALID_AI_PAYLOAD',
        errorMessage:
          'The AI Edge Function returned an unexpected payload structure.',
      };
    }

    return { ok: true, response: parsed };
  } catch (err) {
    return {
      ok: false,
      errorCode: 'NETWORK_ERROR',
      errorMessage: sanitizePublicErrorMessage(
        err,
        'Failed to reach AI Assistant service. Verify network connectivity and retry.'
      ),
    };
  }
}

export async function fetchAiConversationsFromDb(
  businessId: string,
  client: SupabaseClient | null = defaultSupabaseClient
): Promise<AiConversationThread[]> {
  if (!client) return [];

  const { data: convRows, error: convErr } = await client
    .from('ai_conversations')
    .select('*')
    .eq('business_id', businessId)
    .order('updated_at', { ascending: false })
    .limit(30);

  if (convErr) throw new Error(convErr.message);

  const threads: AiConversationThread[] = [];
  for (const c of (convRows ?? []) as DbAiConversationRow[]) {
    const { data: msgRows, error: msgErr } = await client
      .from('ai_messages')
      .select('*')
      .eq('conversation_id', c.id)
      .order('created_at', { ascending: true });

    if (msgErr) throw new Error(msgErr.message);

    const messages: AiChatMessage[] = ((msgRows ?? []) as DbAiMessageRow[]).map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      explainability:
        m.role === 'assistant'
          ? parseExplainableAiResponse(m.explainability_payload) ?? undefined
          : undefined,
      timestamp: m.created_at,
    }));

    threads.push({
      id: c.id,
      title: c.title,
      datasetContextId: c.dataset_id ?? 'active',
      createdAt: c.created_at,
      updatedAt: c.updated_at,
      messages,
    });
  }

  return threads;
}

export async function createAiConversationInDb(
  businessId: string,
  userId: string,
  title: string,
  datasetId: string | null,
  client: SupabaseClient | null = defaultSupabaseClient
): Promise<string | null> {
  if (!client) return null;
  const { data, error } = await client
    .from('ai_conversations')
    .insert({
      business_id: businessId,
      user_id: userId,
      dataset_id: datasetId,
      title,
    })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  return (data as { id: string }).id;
}

export async function persistAiMessageInDb(
  conversationId: string,
  businessId: string,
  userId: string,
  message: AiChatMessage,
  client: SupabaseClient | null = defaultSupabaseClient
): Promise<void> {
  if (!client || message.role === 'error') return;
  await client.from('ai_messages').insert({
    conversation_id: conversationId,
    business_id: businessId,
    user_id: userId,
    role: message.role,
    content: message.content,
    explainability_payload: message.explainability ?? {},
    provider_metadata: message.explainability?.providerMetadata ?? {},
  });
}

export async function deleteAiConversationFromDb(
  conversationId: string,
  client: SupabaseClient | null = defaultSupabaseClient
): Promise<void> {
  if (!client) return;
  const { error } = await client.from('ai_conversations').delete().eq('id', conversationId);
  if (error) throw new Error(error.message);
}
