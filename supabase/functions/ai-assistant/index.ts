// Supabase Edge Function (Deno): Secure Server-Side AI Business Assistant
// Secrets required (configured via `supabase secrets set`, NEVER in frontend code):
//   - GEMINI_API_KEY    (required when LLM_PROVIDER='gemini'; falls back to LLM_API_KEY)
//   - LLM_API_KEY       (alternative/fallback key for Gemini or openai_compatible providers)
//   - LLM_PROVIDER      ('gemini' | 'openai_compatible', default: 'gemini')
//   - LLM_MODEL         (e.g. 'gemini-3.5-flash-lite' or 'gpt-4o-mini')
//   - LLM_BASE_URL      (optional custom endpoint for openai_compatible providers)
//   - ALLOWED_ORIGIN    (optional CORS allow-origin in production, e.g. 'https://app.yourdomain.com')

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { buildGroundedSystemPrompt, type GroundedContextPayload } from './promptBuilder.ts';
import { callConfiguredLlm, LlmProviderError, type ChatTurn, type LlmProviderName } from './providers.ts';

function buildCorsHeaders(): Record<string, string> {
  const allowedOrigin = Deno.env.get('ALLOWED_ORIGIN')?.trim() || '*';
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB — supports large uploaded datasets without truncation
const MAX_QUESTION_CHARS = 4000;
const MAX_HISTORY_TURNS = 8;
const MAX_HISTORY_TURN_CHARS = 2000;
const MAX_REQUESTS_PER_MINUTE = 20;
const MAX_REQUESTS_PER_DAY = 250;

// Fast per-isolate burst window cache (complemented by PostgreSQL RPC `check_ai_rate_limit`)
const memoryMinuteBuckets = new Map<string, { windowStartMs: number; count: number }>();

function checkIsolateRateLimit(userId: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const existing = memoryMinuteBuckets.get(userId);
  if (!existing || now - existing.windowStartMs >= 60_000) {
    memoryMinuteBuckets.set(userId, { windowStartMs: now, count: 1 });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (existing.count >= MAX_REQUESTS_PER_MINUTE) {
    const retryAfterSec = Math.max(1, Math.ceil((60_000 - (now - existing.windowStartMs)) / 1000));
    return { allowed: false, retryAfterSec };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function sanitizeControlChars(input: string, maxLen: number): string {
  let cleaned = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    const isUnsafeControl =
      (code >= 0 && code <= 8) ||
      code === 11 ||
      code === 12 ||
      (code >= 14 && code <= 31) ||
      code === 127;
    cleaned += isUnsafeControl ? ' ' : input[i];
  }
  return cleaned.trim().slice(0, maxLen);
}

function sanitizeEdgeError(err: unknown): string {
  const raw = err instanceof Error ? err.message : '';
  if (!raw || /(sk-[a-z0-9]+|aiza[a-z0-9_-]+|bearer\s+|postgres:\/\/)/i.test(raw)) {
    return 'The AI assistant service could not complete this request cleanly. Check Edge Function logs for details.';
  }
  return raw.slice(0, 200);
}

const VALID_STATEMENT_TYPES = new Set([
  'fact',
  'estimate',
  'forecast',
  'hypothetical',
  'clarification_needed',
  'insufficient_data',
]);
const VALID_EVIDENCE_KINDS = new Set(['actual', 'estimate', 'forecast', 'hypothetical']);

function extractJsonObjectText(rawText: string): string {
  const trimmed = rawText.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  if (fenced) return fenced[1].trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function normalizeLlmResponse(rawText: string, sourceDataset: string, defaultPeriod: string): Record<string, unknown> {
  try {
    const candidate = JSON.parse(extractJsonObjectText(rawText)) as Record<string, unknown>;
    const directAnswer =
      typeof candidate.directAnswer === 'string' && candidate.directAnswer.trim()
        ? candidate.directAnswer.trim()
        : rawText.trim();
    const rawStmt = typeof candidate.statementType === 'string' ? candidate.statementType.trim() : 'fact';
    const statementType = VALID_STATEMENT_TYPES.has(rawStmt) ? rawStmt : 'fact';

    const toStringArray = (val: unknown): string[] =>
      Array.isArray(val) ? val.map((v) => String(v ?? '').trim()).filter(Boolean) : [];

    const evidence = Array.isArray(candidate.evidence)
      ? candidate.evidence
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item) => {
            const rawKind = typeof item.kind === 'string' ? item.kind.trim() : 'actual';
            return {
              metricName: String(item.metricName ?? 'Dataset Metric'),
              value: String(item.value ?? 'N/A'),
              comparisonPeriod: String(item.comparisonPeriod ?? (defaultPeriod || 'Active scope')),
              sourceDataset: String(item.sourceDataset ?? (sourceDataset || 'Uploaded Dataset')),
              kind: VALID_EVIDENCE_KINDS.has(rawKind) ? rawKind : 'actual',
            };
          })
      : [];

    const recommendations = Array.isArray(candidate.recommendations)
      ? candidate.recommendations
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item) => ({
            observedIssue: String(item.observedIssue ?? 'Dataset observation'),
            supportingMetric: String(item.supportingMetric ?? 'See verified metrics'),
            periodEvidence: String(item.periodEvidence ?? (defaultPeriod || 'Active period')),
            possibleExplanation: String(item.possibleExplanation ?? 'Derived from uploaded dataset metrics.'),
            suggestedAction: String(item.suggestedAction ?? 'Review metric details and evaluate next steps.'),
            assumptionsAndLimitations: String(
              item.assumptionsAndLimitations ?? 'Based strictly on uploaded business records.'
            ),
          }))
      : [];

    return {
      directAnswer,
      statementType,
      clarifyingQuestions: toStringArray(candidate.clarifyingQuestions),
      reasoningSteps: toStringArray(candidate.reasoningSteps),
      evidence,
      recommendations,
      dataLimitations: [],
    };
  } catch {
    return {
      directAnswer: rawText.trim() || 'No response text was returned by Gemini.',
      statementType: 'fact',
      clarifyingQuestions: [],
      reasoningSteps: ['Response returned as plain text from Google Gemini.'],
      evidence: [],
      recommendations: [],
      dataLimitations: [],
    };
  }
}

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...buildCorsHeaders(), 'Content-Type': 'application/json', ...extraHeaders },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: buildCorsHeaders() });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed. Use POST.' }, 405);
  }

  try {
    // 0. Guard request payload size before parsing JSON
    const contentLength = Number(req.headers.get('content-length') ?? '0');
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return jsonResponse(
        { code: 'PAYLOAD_TOO_LARGE', error: 'Request payload exceeds the 2 MB limit.' },
        413
      );
    }

    // 1. Verify authenticated Supabase user JWT strictly
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const authHeader = req.headers.get('Authorization');

    if (!supabaseUrl || !supabaseAnonKey || !authHeader) {
      return jsonResponse(
        {
          code: 'UNAUTHORIZED',
          error: 'Valid Supabase authentication session is required to query the AI assistant.',
        },
        401
      );
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authErr,
    } = await userClient.auth.getUser();

    if (authErr || !user) {
      return jsonResponse(
        {
          code: 'UNAUTHORIZED',
          error: 'Authentication verification failed. Please sign in again.',
        },
        401
      );
    }

    // 2. Enforce reasonable per-user request limits (isolate burst + DB RPC quota)
    const burst = checkIsolateRateLimit(user.id);
    if (!burst.allowed) {
      return jsonResponse(
        {
          code: 'RATE_LIMITED',
          error: `AI request rate limit reached (max ${MAX_REQUESTS_PER_MINUTE}/minute). Wait ${burst.retryAfterSec}s before retrying.`,
        },
        429,
        { 'Retry-After': String(burst.retryAfterSec) }
      );
    }

    const { data: dbLimitRows, error: dbLimitErr } = await userClient.rpc('check_ai_rate_limit', {
      p_max_per_minute: MAX_REQUESTS_PER_MINUTE,
      p_max_per_day: MAX_REQUESTS_PER_DAY,
    });

    if (!dbLimitErr && Array.isArray(dbLimitRows) && dbLimitRows[0]) {
      const quota = dbLimitRows[0] as {
        allowed: boolean;
        remaining_minute: number;
        remaining_day: number;
        retry_after_seconds: number;
      };
      if (!quota.allowed) {
        return jsonResponse(
          {
            code: 'RATE_LIMITED',
            error: `AI request quota exceeded (${MAX_REQUESTS_PER_MINUTE}/min, ${MAX_REQUESTS_PER_DAY}/day). Retry after ${quota.retry_after_seconds}s.`,
          },
          429,
          { 'Retry-After': String(quota.retry_after_seconds) }
        );
      }
    }

    // 3. Resolve provider and verify server-side Gemini / LLM API key (never fake AI responses)
    const providerRaw = (Deno.env.get('LLM_PROVIDER')?.trim() || 'gemini') as LlmProviderName;
    const provider: LlmProviderName =
      providerRaw === 'openai_compatible' ? 'openai_compatible' : 'gemini';
    const geminiKey = Deno.env.get('GEMINI_API_KEY')?.trim() ?? '';
    const fallbackLlmKey = Deno.env.get('LLM_API_KEY')?.trim() ?? '';
    const apiKey = provider === 'gemini' ? geminiKey || fallbackLlmKey : fallbackLlmKey || geminiKey;

    if (!apiKey) {
      return jsonResponse(
        {
          code: 'LLM_NOT_CONFIGURED',
          error:
            'No Gemini/LLM API key is configured on the server. Set GEMINI_API_KEY (or LLM_API_KEY) using `supabase secrets set GEMINI_API_KEY=...` to enable live AI responses.',
        },
        503
      );
    }

    const model =
      Deno.env.get('LLM_MODEL')?.trim() ||
      (provider === 'gemini' ? 'gemini-3.5-flash-lite' : 'gpt-4o-mini');
    const fallbackModel = Deno.env.get('LLM_FALLBACK_MODEL')?.trim() || undefined;
    const baseUrl = Deno.env.get('LLM_BASE_URL')?.trim() || undefined;

    // 4. Read, validate, and sanitize request payload
    const rawBodyText = await req.text();
    if (rawBodyText.length > MAX_BODY_BYTES) {
      return jsonResponse(
        { code: 'PAYLOAD_TOO_LARGE', error: 'Request payload exceeds the 2 MB limit.' },
        413
      );
    }

    let body: {
      question?: string;
      history?: ChatTurn[];
      context?: GroundedContextPayload;
    };
    try {
      body = JSON.parse(rawBodyText) as {
        question?: string;
        history?: ChatTurn[];
        context?: GroundedContextPayload;
      };
    } catch {
      return jsonResponse(
        { code: 'INVALID_REQUEST', error: 'Request body must be valid JSON.' },
        400
      );
    }

    const question = sanitizeControlChars(body.question ?? '', MAX_QUESTION_CHARS);
    if (!question) {
      return jsonResponse({ code: 'INVALID_REQUEST', error: 'Question cannot be empty.' }, 400);
    }
    if (!body.context) {
      return jsonResponse(
        { code: 'INVALID_REQUEST', error: 'Grounded business context is required.' },
        400
      );
    }

    const systemPrompt = buildGroundedSystemPrompt(body.context);
    const recentHistory = Array.isArray(body.history)
      ? body.history.slice(-MAX_HISTORY_TURNS).map((turn) => ({
          role: turn.role === 'assistant' ? ('assistant' as const) : ('user' as const),
          content: sanitizeControlChars(String(turn.content ?? ''), MAX_HISTORY_TURN_CHARS),
        }))
      : [];

    const llmResult = await callConfiguredLlm(
      { provider, apiKey, model, fallbackModel, baseUrl },
      systemPrompt,
      recentHistory,
      question
    );

    const parsedPayload = normalizeLlmResponse(
      llmResult.rawText,
      body.context.sourceDatasetName ?? 'Uploaded Dataset',
      body.context.calculationPeriod ?? 'Active scope'
    );

    return jsonResponse({
      ...parsedPayload,
      providerMetadata: {
        provider: llmResult.provider,
        model: llmResult.model,
        fallbackUsed: Boolean(llmResult.fallbackUsed),
        userId: user.id,
      },
    });
  } catch (err) {
    console.error('[ai-assistant] Internal error:', err);
    if (err instanceof LlmProviderError) {
      return jsonResponse(
        { code: err.code, error: sanitizeEdgeError(err) },
        err.status,
        err.retryAfterSeconds ? { 'Retry-After': String(err.retryAfterSeconds) } : {}
      );
    }
    return jsonResponse({ code: 'LLM_SERVICE_ERROR', error: sanitizeEdgeError(err) }, 502);
  }
});
