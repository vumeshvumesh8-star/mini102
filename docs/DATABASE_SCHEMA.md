# ClarionBI — PostgreSQL Database Schema & RLS Documentation

ClarionBI uses **19 PostgreSQL tables** defined across four incremental migrations in `supabase/migrations/`:
- [`001_initial_schema.sql`](../supabase/migrations/001_initial_schema.sql) — Core 17 tables, UUID primary keys, timestamps, `set_updated_at()` trigger, CHECK constraints, and indexes.
- [`002_rls_policies.sql`](../supabase/migrations/002_rls_policies.sql) — Auth onboarding trigger (`handle_new_user()`), authorization helper (`is_authorized_business()`), and Row Level Security policies.
- [`003_dataset_types_and_inventory.sql`](../supabase/migrations/003_dataset_types_and_inventory.sql) — Multi-dataset typing (`dataset_type`, `rejected_row_count`) and table #18 (`inventory_records`).
- [`004_security_hardening_and_preferences.sql`](../supabase/migrations/004_security_hardening_and_preferences.sql) — `profiles.user_preferences`, server-side upload file size/MIME constraints, `50,000`-row dataset cap trigger (`enforce_dataset_row_limits()`), table #19 (`ai_rate_limits`), and atomic RPC `check_ai_rate_limit()`.

---

## Entity & Access Table Inventory (19 Tables)

| # | Table (`public.*`) | Primary Key | Key Foreign Keys / Relationships | RLS Policy Rule (`auth.uid()`) |
|---|---|---|---|---|
| 1 | `profiles` | `id (UUID)` | References `auth.users(id) ON DELETE CASCADE` | `auth.uid() = id` (SELECT, INSERT, UPDATE) |
| 2 | `businesses` | `id (UUID)` | `owner_id -> auth.users(id)` | `auth.uid() = owner_id` (ALL) |
| 3 | `datasets` | `id (UUID)` | `business_id -> businesses(id)`, `user_id -> auth.users(id)` | `auth.uid() = user_id AND is_authorized_business(business_id)` |
| 4 | `uploaded_files` | `id (UUID)` | `business_id`, `dataset_id -> datasets(id)`, `user_id` | `auth.uid() = user_id AND is_authorized_business(business_id)` |
| 5 | `sales_transactions` | `id (UUID)` | `business_id`, `dataset_id`, `user_id` | `auth.uid() = user_id AND is_authorized_business(business_id)` |
| 6 | `income_statements` | `id (UUID)` | `business_id`, `dataset_id`, `user_id` | `auth.uid() = user_id AND is_authorized_business(business_id)` |
| 7 | `balance_sheets` | `id (UUID)` | `business_id`, `dataset_id`, `user_id` | `auth.uid() = user_id AND is_authorized_business(business_id)` |
| 8 | `cash_flow_statements` | `id (UUID)` | `business_id`, `dataset_id`, `user_id` | `auth.uid() = user_id AND is_authorized_business(business_id)` |
| 9 | `customers` | `id (UUID)` | `business_id`, `dataset_id`, `user_id` | `auth.uid() = user_id AND is_authorized_business(business_id)` |
| 10 | `products` | `id (UUID)` | `business_id`, `dataset_id`, `user_id` | `auth.uid() = user_id AND is_authorized_business(business_id)` |
| 11 | `business_metrics` | `id (UUID)` | `business_id`, `dataset_id`, `user_id` | `auth.uid() = user_id AND is_authorized_business(business_id)` |
| 12 | `analytics_results` | `id (UUID)` | `business_id`, `dataset_id`, `user_id` | `auth.uid() = user_id AND is_authorized_business(business_id)` |
| 13 | `forecasts` | `id (UUID)` | `business_id`, `dataset_id`, `user_id` | `auth.uid() = user_id AND is_authorized_business(business_id)` |
| 14 | `scenarios` | `id (UUID)` | `business_id`, `dataset_id`, `user_id` | `auth.uid() = user_id AND is_authorized_business(business_id)` |
| 15 | `ai_conversations` | `id (UUID)` | `business_id`, `dataset_id`, `user_id` | `auth.uid() = user_id AND is_authorized_business(business_id)` |
| 16 | `ai_messages` | `id (UUID)` | `conversation_id -> ai_conversations(id)`, `business_id`, `user_id` | `auth.uid() = user_id AND is_authorized_business(business_id)` |
| 17 | `generated_reports` | `id (UUID)` | `business_id`, `dataset_id`, `user_id` | `auth.uid() = user_id AND is_authorized_business(business_id)` |
| 18 | `inventory_records` | `id (UUID)` | `business_id`, `dataset_id`, `user_id` | `auth.uid() = user_id AND is_authorized_business(business_id)` |
| 19 | `ai_rate_limits` | `(user_id, bucket_day)` | `user_id -> auth.users(id)` | `auth.uid() = user_id` (SELECT, INSERT, UPDATE) |

---

## Key Server-Side Functions, Triggers & Constraints

1. **`public.is_authorized_business(target_business_id UUID)`** (`SECURITY DEFINER`, `SET search_path = public`): verifies `EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = target_business_id AND b.owner_id = auth.uid())`.
2. **`public.handle_new_user()`** (`AFTER INSERT ON auth.users`): automatically provisions a `public.profiles` row and default `public.businesses` workspace on registration.
3. **`public.set_updated_at()`**: maintains `updated_at = NOW()` on record updates across core tables.
4. **Server-Side Upload & Dataset Integrity (`004`):**
   - `uploaded_files.chk_uploaded_files_size_limit`: enforces `file_size_bytes > 0 AND file_size_bytes <= 10485760` (`10 MB`).
   - `uploaded_files.chk_uploaded_files_mime_allowed`: allows only `text/csv`, `application/csv`, `text/plain`, `application/vnd.ms-excel`.
   - `trg_enforce_dataset_row_limits`: rejects inserts/updates on `datasets` exceeding `50,000` rows.
   - `datasets.uq_datasets_business_name`: prevents duplicate dataset names within the same business workspace.
5. **AI Rate Limiting RPC (`public.check_ai_rate_limit(p_max_per_minute, p_max_per_day)`):**
   - Atomically increments minute and UTC-day counters in `public.ai_rate_limits` for `auth.uid()`.
   - Executed exclusively by authenticated callers (`REVOKE ALL ... FROM PUBLIC; GRANT EXECUTE ... TO authenticated`) from `supabase/functions/ai-assistant/index.ts`.
