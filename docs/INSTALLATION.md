# ClarionBI — Installation Guide

This guide covers installing dependencies, configuring environment variables without exposing secrets, applying Supabase PostgreSQL migrations, deploying the optional server-side AI Edge Function, and running the application locally or for production.

---

## 1. Prerequisites
- **Node.js** `20.x` or newer (includes `npm`)
- **Git** (optional, for cloning)
- **Supabase Account & Project** (free or paid tier, required only for live authentication, cloud PostgreSQL persistence, and live server-side AI calls)
- **Supabase CLI** (optional, required only if deploying migrations/Edge Functions via CLI instead of the Supabase Web Dashboard)

> **Offline Prototype Mode:** You can install and run the full React analytics engine, CSV ingestion pipeline, 25 KPI calculators, statistical anomaly monitoring, forecasting, What-If simulator, and PDF/CSV/Excel reports locally **without** configuring Supabase by choosing **Preview Prototype (Offline Local Mode)** on `/login`. Live AI responses and cloud persistence remain disabled until Supabase credentials and secrets are configured.

---

## 2. Install Project Dependencies

```bash
cd mini01
npm install
```

On Windows PowerShell environments with strict script execution policies (`npm.ps1` blocked), invoke:

```powershell
npm.cmd install
```

---

## 3. Configure Environment Variables (Client-Safe Only)

Copy the secret-free template `.env.example` to `.env`:

```bash
cp .env.example .env
```

Edit `.env` with your **public** Supabase Project URL and public Anon Key (found in **Supabase Dashboard → Project Settings → API**):

```env
VITE_APP_NAME="ClarionBI — Explainable AI Decision Support"
VITE_APP_ENV="development"
VITE_SUPABASE_URL="https://your-project-id.supabase.co"
VITE_SUPABASE_ANON_KEY="your-public-anon-key"
```

### Critical Security Rules
- **NEVER** put `SUPABASE_SERVICE_ROLE_KEY`, database passwords, or LLM API keys (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `LLM_API_KEY`) into `.env` or any `VITE_*` variable. Vite embeds every `VITE_*` variable into client JavaScript.
- `.env` is ignored by `.gitignore` and must never be committed.

---

## 4. Apply PostgreSQL Migrations & Deploy Edge Functions

See [`supabase/README.md`](../supabase/README.md) for full step-by-step instructions. Summary:

1. Run `supabase/migrations/001_initial_schema.sql`
2. Run `supabase/migrations/002_rls_policies.sql`
3. Run `supabase/migrations/003_dataset_types_and_inventory.sql`
4. Run `supabase/migrations/004_security_hardening_and_preferences.sql`
5. Optionally deploy the AI assistant Edge Function and set server-only secrets:
   ```bash
   supabase functions deploy ai-assistant
   supabase secrets set LLM_PROVIDER="gemini" LLM_MODEL="gemini-2.5-flash" LLM_API_KEY="your-secret-key"
   ```

---

## 5. Run & Verify Locally

| Command | Purpose |
|---|---|
| `npm run dev` | Starts Vite development server (`http://localhost:5173`) |
| `npm run test` | Runs Vitest unit & integration test suite |
| `npm run typecheck` | Runs strict TypeScript checks (`tsc -b`) |
| `npm run lint` | Runs ESLint checks across source & Edge Function code |
| `npm run build` | Builds production assets into `dist/` |
| `npm run preview` | Serves the production `dist/` build locally |

Visit `/connection-test` after starting the app to confirm Supabase Auth, schema tables, and RLS readiness.
