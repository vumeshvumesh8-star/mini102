# ClarionBI — Supabase Production Deployment Guide

This guide covers configuring a production Supabase project matching [`supabase/config.toml`](../supabase/config.toml), applying all 4 verified migrations, configuring authentication redirect URLs, and deploying the rate-limited `ai-assistant` Edge Function.

---

## 1. Create & Link Production Project

```bash
supabase login
supabase link --project-ref <your-production-project-ref>
```

---

## 2. Apply All 4 Database Migrations (In Exact Order)

Using CLI:
```bash
supabase db push
```

Or manually via **Supabase Dashboard → SQL Editor**:
1. [`supabase/migrations/001_initial_schema.sql`](../supabase/migrations/001_initial_schema.sql) — Creates 17 core tables, triggers, constraints, and indexes.
2. [`supabase/migrations/002_rls_policies.sql`](../supabase/migrations/002_rls_policies.sql) — Creates `is_authorized_business()`, onboarding trigger `handle_new_user()`, enables RLS, and defines owner/user policies.
3. [`supabase/migrations/003_dataset_types_and_inventory.sql`](../supabase/migrations/003_dataset_types_and_inventory.sql) — Adds `dataset_type`, `rejected_row_count`, and table #18 `inventory_records` with RLS.
4. [`supabase/migrations/004_security_hardening_and_preferences.sql`](../supabase/migrations/004_security_hardening_and_preferences.sql) — Adds `profiles.user_preferences`, `uploaded_files` size/MIME constraints, `50,000`-row trigger cap, table #19 `ai_rate_limits` with RLS, and RPC `check_ai_rate_limit`.

### Verify Migrations & RLS Policies
In SQL Editor, verify every table in `public` has `rowsecurity = true`:
```sql
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;
```
Expected result: all `19` tables return `rowsecurity = true`.

---

## 3. Configure Authentication & Redirect URLs
In **Supabase Dashboard → Authentication → URL Configuration** (mirroring `supabase/config.toml`):
- **Site URL:** `https://your-production-domain.com`
- **Additional Redirect URLs:**
  - `https://your-production-domain.com/reset-password`
  - `https://your-production-domain.com/login`
- In **Authentication → Providers → Email**:
  - Enable Email Sign-up & Confirm Email.
  - Set minimum password length to `8`.

---

## 4. Deploy & Configure the Server-Side AI Edge Function

```bash
supabase functions deploy ai-assistant
supabase secrets set \
  LLM_PROVIDER="gemini" \
  LLM_MODEL="gemini-2.5-flash" \
  LLM_API_KEY="YOUR_SECRET_LLM_KEY" \
  ALLOWED_ORIGIN="https://your-production-domain.com"
```

### Server Controls Enforced Automatically
- JWT verification (`verify_jwt = true` in `config.toml` + `userClient.auth.getUser()` inside `index.ts`).
- `128 KB` payload cap, `1,500`-char question limit, control-character sanitization.
- Two-layer rate limit: `20 req/min` isolate burst protection + `250 req/day` persistent quota via `check_ai_rate_limit`.
- Credential isolation & sanitized error handling.
