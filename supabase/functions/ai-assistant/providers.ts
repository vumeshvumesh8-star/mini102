export type LlmProviderName = 'gemini' | 'openai_compatible';

export interface ProviderConfig {
  provider: LlmProviderName;
  apiKey: string;
  model: string;
  fallbackModel?: string;
  baseUrl?: string;
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export class LlmProviderError extends Error {
  status: number;
  code: string;
  retryAfterSeconds?: number;

  constructor(message: string, status: number, code: string, retryAfterSeconds?: number) {
    super(message);
    this.name = 'LlmProviderError';
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

const RETRYABLE_GEMINI_STATUSES = new Set([408, 429, 500, 502, 503, 504]);
const FALLBACK_GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-3.7-flash',
  'gemini-3.6-flash',
  'gemini-3-flash-preview',
];

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildGeminiCandidateModels(primaryModel: string, fallbackModel?: string): string[] {
  const normalized = primaryModel.trim() || 'gemini-3.5-flash-lite';
  const list = [normalized];
  const configuredFallbacks = (fallbackModel ?? '')
    .split(',')
    .map((m) => m.trim())
    .filter((m) => m.length > 0);
  for (const candidate of [...configuredFallbacks, ...FALLBACK_GEMINI_MODELS]) {
    if (!list.includes(candidate)) {
      list.push(candidate);
    }
  }
  return list;
}

function computeBackoffWithJitterMs(attempt: number, retryAfterHeader?: string | null): number {
  const retryAfterSec = retryAfterHeader ? Number(retryAfterHeader) : NaN;
  if (Number.isFinite(retryAfterSec) && retryAfterSec > 0 && retryAfterSec <= 10) {
    return Math.round(retryAfterSec * 1000);
  }
  const baseMs = Math.min(6_000, 1_000 * 2 ** attempt);
  const jitterMs = Math.floor(Math.random() * 350);
  return baseMs + jitterMs;
}

const GEMINI_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    directAnswer: { type: 'STRING' },
    statementType: {
      type: 'STRING',
      enum: ['fact', 'estimate', 'forecast', 'hypothetical', 'clarification_needed', 'insufficient_data'],
    },
    clarifyingQuestions: { type: 'ARRAY', items: { type: 'STRING' } },
    reasoningSteps: { type: 'ARRAY', items: { type: 'STRING' } },
    evidence: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          metricName: { type: 'STRING' },
          value: { type: 'STRING' },
          comparisonPeriod: { type: 'STRING' },
          sourceDataset: { type: 'STRING' },
          kind: { type: 'STRING', enum: ['actual', 'estimate', 'forecast', 'hypothetical'] },
        },
        required: ['metricName', 'value', 'comparisonPeriod', 'sourceDataset', 'kind'],
      },
    },
    recommendations: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          observedIssue: { type: 'STRING' },
          supportingMetric: { type: 'STRING' },
          periodEvidence: { type: 'STRING' },
          possibleExplanation: { type: 'STRING' },
          suggestedAction: { type: 'STRING' },
          assumptionsAndLimitations: { type: 'STRING' },
        },
        required: [
          'observedIssue',
          'supportingMetric',
          'periodEvidence',
          'possibleExplanation',
          'suggestedAction',
          'assumptionsAndLimitations',
        ],
      },
    },
    dataLimitations: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: [
    'directAnswer',
    'statementType',
    'clarifyingQuestions',
    'reasoningSteps',
    'evidence',
    'recommendations',
    'dataLimitations',
  ],
};

export async function callConfiguredLlm(
  config: ProviderConfig,
  systemPrompt: string,
  history: ChatTurn[],
  userQuestion: string
): Promise<{ rawText: string; provider: string; model: string; fallbackUsed?: boolean }> {
  if (config.provider === 'gemini') {
    const contents = [
      ...history
        .filter((turn) => turn.content.trim().length > 0)
        .map((turn) => ({
          role: turn.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: turn.content }],
        })),
      {
        role: 'user',
        parts: [{ text: userQuestion }],
      },
    ];

    const requestBody = JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents,
      generationConfig: {
        maxOutputTokens: 2048,
        responseMimeType: 'application/json',
        responseSchema: GEMINI_RESPONSE_SCHEMA,
      },
    });

    const candidateModels = buildGeminiCandidateModels(config.model, config.fallbackModel);
    let lastError: LlmProviderError | null = null;

    for (let mIdx = 0; mIdx < candidateModels.length; mIdx += 1) {
      const targetModel = candidateModels[mIdx];
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        targetModel
      )}:generateContent`;
      const maxAttemptsForModel = mIdx === 0 ? 4 : 1;

      for (let attempt = 0; attempt < maxAttemptsForModel; attempt += 1) {
        try {
          const res = await fetch(endpoint, {
            method: 'POST',
            signal: AbortSignal.timeout(18_000),
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': config.apiKey,
            },
            body: requestBody,
          });

          if (res.ok) {
            const payload = await res.json();
            const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (typeof rawText === 'string' && rawText.trim()) {
              return {
                rawText,
                provider: 'gemini',
                model: targetModel,
                fallbackUsed: mIdx > 0,
              };
            }
            lastError = new LlmProviderError(
              'Google Gemini returned an empty response. Please try asking again.',
              502,
              'LLM_SERVICE_ERROR'
            );
            continue;
          }

          if (res.status === 401 || res.status === 403) {
            throw new LlmProviderError(
              `Gemini API authentication failed (${res.status}). Verify GEMINI_API_KEY in Supabase Edge Function secrets.`,
              502,
              'GEMINI_AUTH_ERROR'
            );
          }

          const errText = await res.text();
          if (res.status === 400) {
            throw new LlmProviderError(
              `Gemini rejected the request payload (400): ${errText.slice(0, 200)}`,
              400,
              'INVALID_REQUEST'
            );
          }

          // If a model ID is unavailable/not found (404), immediately try the next fallback model
          // without overwriting a prior transient 503/429 error from the primary model.
          if (res.status === 404) {
            if (!lastError) {
              lastError = new LlmProviderError(
                `Configured Gemini model "${targetModel}" is unavailable (404).`,
                502,
                'GEMINI_MODEL_UNAVAILABLE'
              );
            }
            break;
          }

          const isHighDemand = res.status === 503 || /high demand|unavailable|overloaded/i.test(errText);
          if (res.status === 429) {
            lastError = new LlmProviderError(
              'Google Gemini rate limit reached (429). Please wait a few seconds and retry.',
              429,
              'GEMINI_RATE_LIMIT',
              10
            );
          } else if (isHighDemand) {
            lastError = new LlmProviderError(
              'Google Gemini is temporarily experiencing high demand (503). Please wait a few seconds and try again — your verified dataset metrics are still shown below.',
              503,
              'GEMINI_HIGH_DEMAND',
              5
            );
          } else {
            lastError = new LlmProviderError(
              `Gemini API error (${res.status}): ${errText.slice(0, 220)}`,
              502,
              'LLM_SERVICE_ERROR'
            );
          }

          if (RETRYABLE_GEMINI_STATUSES.has(res.status) && attempt + 1 < maxAttemptsForModel) {
            await sleepMs(computeBackoffWithJitterMs(attempt, res.headers.get('retry-after')));
            continue;
          }
          if (!RETRYABLE_GEMINI_STATUSES.has(res.status)) {
            throw lastError;
          }
        } catch (err) {
          if (err instanceof LlmProviderError) {
            throw err;
          }
          const isTimeout = err instanceof Error && err.name === 'TimeoutError';
          lastError = new LlmProviderError(
            isTimeout
              ? 'Google Gemini request timed out while waiting for a response. Please try again.'
              : 'Temporary network error contacting Google Gemini. Please retry shortly.',
            503,
            'GEMINI_HIGH_DEMAND',
            5
          );
          if (attempt + 1 < maxAttemptsForModel) {
            await sleepMs(computeBackoffWithJitterMs(attempt));
            continue;
          }
        }
      }
    }

    throw (
      lastError ??
      new LlmProviderError(
        'Google Gemini is temporarily unavailable (503). Please try again shortly.',
        503,
        'GEMINI_HIGH_DEMAND',
        5
      )
    );
  }

  // OpenAI-compatible provider (OpenAI, Groq, OpenRouter, Together, etc.)
  const baseUrl = (config.baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        ...history,
        { role: 'user', content: userQuestion },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`LLM provider error (${res.status}): ${errText.slice(0, 300)}`);
  }

  const payload = await res.json();
  const rawText = payload?.choices?.[0]?.message?.content;
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new Error('LLM provider returned an empty completion.');
  }

  return { rawText, provider: 'openai_compatible', model: config.model };
}
