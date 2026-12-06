# Supabase Database & Auth Setup Guide

## 1. Create a Supabase Project
1. Sign in at [https://supabase.com](https://supabase.com) and create a new project.
2. Open **Project Settings → API** and copy:
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon / public key** → `VITE_SUPABASE_ANON_KEY`
3. Copy `.env.example` to `.env` in the project root and paste those two public values.
   > **Never** place the `service_role` key or database password in `.env` or any `VITE_*` variable.

## 2. Apply SQL Migrations

### Option A: One-Click All-in-One SQL Script (Fastest & Non-Destructive)
1. Open **SQL Editor → New Query** in your Supabase project.
2. Paste the contents of [`SAFE_SCHEMA_AND_RLS_SETUP.sql`](./SAFE_SCHEMA_AND_RLS_SETUP.sql) and click **Run**.
   *(Safe and idempotent: creates only missing tables, triggers, constraints, and RLS policies without touching existing tables, data, or users.)*

### Option B: Individual Migrations (SQL Editor or Supabase CLI)
1. Open **SQL Editor → New Query** in your Supabase project.
2. Paste [`migrations/001_initial_schema.sql`](./migrations/001_initial_schema.sql) and click **Run**.
3. Open a second query, paste [`migrations/002_rls_policies.sql`](./migrations/002_rls_policies.sql), and click **Run**.
4. Open a third query, paste [`migrations/003_dataset_types_and_inventory.sql`](./migrations/003_dataset_types_and_inventory.sql), and click **Run**.
5. Open a fourth query, paste [`migrations/004_security_hardening_and_preferences.sql`](./migrations/004_security_hardening_and_preferences.sql), and click **Run**.

> Migration `004` adds persisted `user_preferences`, PostgreSQL CSV upload constraints (`<= 10 MB`, allowed CSV MIME types, `<= 50,000` rows), and the `ai_rate_limits` / `check_ai_rate_limit` RPC (20 req/min, 250 req/day).

### Option B: Supabase CLI
```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase db push
```

## 3. Configure Authentication Redirect URLs
In **Authentication → URL Configuration**:
- Set **Site URL** to `http://localhost:5173` (or your production domain).
- Add `http://localhost:5173/reset-password` under **Redirect URLs** so Forgot Password / Reset Password email links work seamlessly.

## 4. Deploy & Configure the AI Business Assistant Edge Function
Secret LLM API keys **must only** be stored as Supabase Edge Function secrets (never in `.env` or `VITE_*`).

```bash
supabase functions deploy ai-assistant
supabase secrets set LLM_PROVIDER="gemini" LLM_MODEL="gemini-2.5-flash" LLM_API_KEY="your-secret-api-key"
```
For OpenAI-compatible providers (OpenAI, Groq, OpenRouter):
```bash
supabase secrets set LLM_PROVIDER="openai_compatible" LLM_MODEL="gpt-4o-mini" LLM_BASE_URL="https://api.openai.com/v1" LLM_API_KEY="your-secret-api-key"
```

## 5. Verify Connection
Start the app (`npm run dev`), visit `/connection-test` (or **Settings → Supabase Connection Test**), and click **Run Connection Test**.
