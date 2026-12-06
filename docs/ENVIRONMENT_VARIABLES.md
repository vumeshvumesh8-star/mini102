# ClarionBI — Environment Variable Guide

ClarionBI strictly separates **public client-safe variables** (`VITE_*`) from **server-only secrets** (Supabase Edge Function secrets).

---

## 1. Client-Side Variables (`.env.local` / `.env` / Hosting Provider UI)

Declared and Zod-validated in [`src/config/env.ts`](../src/config/env.ts). Templates live in [`.env.example`](../.env.example) and [`.env.production.example`](../.env.production.example).

> **Note:** ClarionBI runs on **Vite**, which only exposes variables prefixed with `VITE_*` (never `NEXT_PUBLIC_*`). Store your local secrets/keys only in git-ignored `.env.local` or `.env`.

| Variable | Required | Allowed Values / Example | Purpose | Public/Secret |
|---|---|---|---|---|
| `VITE_APP_NAME` | Optional | `"ClarionBI — Explainable AI Decision Support"` | Application title shown in sidebar & branding | Public |
| `VITE_APP_ENV` | Recommended | `development` \| `staging` \| `production` | Controls runtime environment; `"production"` disables Offline Local Preview bypass | Public |
| `VITE_SUPABASE_URL` | Required for live backend | `https://<project-ref>.supabase.co` | Public Supabase API endpoint URL | Public |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Required (or `VITE_SUPABASE_ANON_KEY`) | Supabase `sb_publishable_...` key | Public client API key sent via `apikey` header | Public (RLS-gated) |
| `VITE_SUPABASE_ANON_KEY` | Alternative to `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase legacy `anon` JWT or Publishable key | Backward-compatible alias accepted by `resolveSupabasePublicConfig` | Public (RLS-gated) |

---

## 2. Server-Side Edge Function Secrets (Supabase Secrets ONLY)

Configured **exclusively** via `supabase secrets set` (never inside `.env`, `.env.production.example`, or `VITE_*`).

| Secret Name | Required | Example / Default | Purpose |
|---|---|---|---|
| `LLM_API_KEY` | Required for `/ai-assistant` | Secret Gemini or OpenAI-compatible API key | Authenticates outbound server-side LLM calls from `supabase/functions/ai-assistant` |
| `LLM_PROVIDER` | Optional | `gemini` (default) or `openai_compatible` | Selects upstream provider formatter in `providers.ts` |
| `LLM_MODEL` | Optional | `gemini-2.5-flash` or `gpt-4o-mini` | Selects model ID used by the Edge Function |
| `LLM_BASE_URL` | Optional | `https://api.openai.com/v1` | Custom endpoint base URL for `openai_compatible` providers |
| `ALLOWED_ORIGIN` | Recommended in Prod | `https://app.yourdomain.com` | Restricts CORS `Access-Control-Allow-Origin` header on `ai-assistant` Edge Function (defaults to `*` if unset) |

> **Built-in Supabase Runtime Variables:** `SUPABASE_URL` and `SUPABASE_ANON_KEY` are injected automatically into Edge Functions by Supabase Deno runtime. `SUPABASE_SERVICE_ROLE_KEY` is never exposed to client code or Edge Function responses.
