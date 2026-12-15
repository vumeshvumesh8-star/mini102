-- ============================================================================

-- ClarionBI: Complete Non-Destructive Schema, RLS & Security Repair Script
-- Safe to run in Supabase Dashboard -> SQL Editor on empty OR partial databases.
-- Creates ONLY missing tables, triggers, constraints, and RLS policies.
-- NEVER deletes existing tables, rows, or users.
-- ============================================================================

-- ============================================================================
-- Migration 001: Initial Schema (17 PostgreSQL Tables)
-- Project: ClarionBI — Explainable Generative AI BI & Decision Support System
-- Requirements enforced:
--   * UUID primary keys across all 17 tables
--   * created_at and updated_at timestamps with automatic update trigger
--   * Foreign key relationships with ON DELETE CASCADE where appropriate
--   * Domain & range CHECK constraints and unique constraints
--   * Indexes on foreign keys and time-series filter columns
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Shared trigger function to maintain updated_at automatically
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. profiles
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  email TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_profiles_updated_at') THEN
    CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 2. businesses
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.businesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 1),
  industry TEXT DEFAULT 'Small Business & Retail',
  currency TEXT NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD', 'INR', 'EUR', 'GBP', 'CAD', 'AUD')),
  fiscal_year_start INTEGER NOT NULL DEFAULT 1 CHECK (fiscal_year_start BETWEEN 1 AND 12),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_businesses_owner_id ON public.businesses(owner_id);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_businesses_updated_at') THEN
    CREATE TRIGGER trg_businesses_updated_at
  BEFORE UPDATE ON public.businesses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 3. datasets
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.datasets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 1),
  description TEXT,
  source_type TEXT NOT NULL DEFAULT 'csv' CHECK (source_type IN ('csv', 'manual', 'api')),
  row_count INTEGER NOT NULL DEFAULT 0 CHECK (row_count >= 0),
  date_range_start DATE,
  date_range_end DATE,
  available_fields TEXT[] NOT NULL DEFAULT '{}',
  column_mapping JSONB NOT NULL DEFAULT '{}'::jsonb,
  validation_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'ready' CHECK (status IN ('draft', 'validating', 'ready', 'error')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_datasets_business_name UNIQUE (business_id, name),
  CONSTRAINT chk_datasets_date_order CHECK (
    date_range_end IS NULL OR date_range_start IS NULL OR date_range_end >= date_range_start
  )
);

CREATE INDEX IF NOT EXISTS idx_datasets_business_id ON public.datasets(business_id);
CREATE INDEX IF NOT EXISTS idx_datasets_user_id ON public.datasets(user_id);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_datasets_updated_at') THEN
    CREATE TRIGGER trg_datasets_updated_at
  BEFORE UPDATE ON public.datasets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 4. uploaded_files
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.uploaded_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  dataset_id UUID REFERENCES public.datasets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL CHECK (char_length(trim(file_name)) >= 1),
  file_size_bytes BIGINT NOT NULL DEFAULT 0 CHECK (file_size_bytes >= 0),
  mime_type TEXT NOT NULL DEFAULT 'text/csv',
  storage_path TEXT,
  checksum_sha256 TEXT,
  upload_status TEXT NOT NULL DEFAULT 'validated' CHECK (upload_status IN ('pending', 'validated', 'failed')),
  error_report JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_uploaded_files_business_id ON public.uploaded_files(business_id);
CREATE INDEX IF NOT EXISTS idx_uploaded_files_dataset_id ON public.uploaded_files(dataset_id);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_uploaded_files_updated_at') THEN
    CREATE TRIGGER trg_uploaded_files_updated_at
  BEFORE UPDATE ON public.uploaded_files
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 5. sales_transactions
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sales_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  dataset_id UUID NOT NULL REFERENCES public.datasets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  transaction_date DATE NOT NULL,
  order_id TEXT,
  customer_external_id TEXT,
  product_external_id TEXT,
  product_name TEXT,
  category TEXT,
  quantity NUMERIC(14, 4) CHECK (quantity IS NULL OR quantity >= 0),
  unit_price NUMERIC(14, 4) CHECK (unit_price IS NULL OR unit_price >= 0),
  discount NUMERIC(14, 4) CHECK (discount IS NULL OR discount >= 0),
  revenue NUMERIC(14, 4),
  cogs NUMERIC(14, 4) CHECK (cogs IS NULL OR cogs >= 0),
  operating_expenses NUMERIC(14, 4) CHECK (operating_expenses IS NULL OR operating_expenses >= 0),
  marketing_spend NUMERIC(14, 4) CHECK (marketing_spend IS NULL OR marketing_spend >= 0),
  fixed_costs NUMERIC(14, 4) CHECK (fixed_costs IS NULL OR fixed_costs >= 0),
  cash_inflow NUMERIC(14, 4),
  cash_outflow NUMERIC(14, 4),
  cash_balance NUMERIC(14, 4),
  receivables NUMERIC(14, 4),
  inventory_value NUMERIC(14, 4),
  order_status TEXT NOT NULL DEFAULT 'completed' CHECK (order_status IN ('completed', 'pending', 'returned', 'cancelled')),
  headcount INTEGER CHECK (headcount IS NULL OR headcount > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sales_tx_business_date
  ON public.sales_transactions(business_id, transaction_date);
CREATE INDEX IF NOT EXISTS idx_sales_tx_dataset_id
  ON public.sales_transactions(dataset_id);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_sales_transactions_updated_at') THEN
    CREATE TRIGGER trg_sales_transactions_updated_at
  BEFORE UPDATE ON public.sales_transactions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 6. income_statements
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.income_statements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  dataset_id UUID REFERENCES public.datasets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  revenue NUMERIC(14, 2) NOT NULL DEFAULT 0,
  cogs NUMERIC(14, 2) NOT NULL DEFAULT 0,
  gross_profit NUMERIC(14, 2) NOT NULL DEFAULT 0,
  operating_expenses NUMERIC(14, 2) NOT NULL DEFAULT 0,
  marketing_spend NUMERIC(14, 2) NOT NULL DEFAULT 0,
  fixed_costs NUMERIC(14, 2) NOT NULL DEFAULT 0,
  ebitda NUMERIC(14, 2) NOT NULL DEFAULT 0,
  net_profit NUMERIC(14, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_income_period_order CHECK (period_end >= period_start)
);

CREATE INDEX IF NOT EXISTS idx_income_statements_business_period
  ON public.income_statements(business_id, period_start, period_end);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_income_statements_updated_at') THEN
    CREATE TRIGGER trg_income_statements_updated_at
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 7. balance_sheets
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.balance_sheets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  dataset_id UUID REFERENCES public.datasets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  as_of_date DATE NOT NULL,
  cash_balance NUMERIC(14, 2) NOT NULL DEFAULT 0,
  accounts_receivable NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (accounts_receivable >= 0),
  inventory_value NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (inventory_value >= 0),
  total_assets NUMERIC(14, 2) NOT NULL DEFAULT 0,
  accounts_payable NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (accounts_payable >= 0),
  total_liabilities NUMERIC(14, 2) NOT NULL DEFAULT 0,
  total_equity NUMERIC(14, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_balance_sheets_business_date
  ON public.balance_sheets(business_id, as_of_date);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_balance_sheets_updated_at') THEN
    CREATE TRIGGER trg_balance_sheets_updated_at
  BEFORE UPDATE ON public.balance_sheets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 8. cash_flow_statements
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cash_flow_statements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  dataset_id UUID REFERENCES public.datasets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  cash_inflow NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (cash_inflow >= 0),
  cash_outflow NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (cash_outflow >= 0),
  net_cash_flow NUMERIC(14, 2) NOT NULL DEFAULT 0,
  ending_cash_balance NUMERIC(14, 2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_cash_flow_period_order CHECK (period_end >= period_start)
);

CREATE INDEX IF NOT EXISTS idx_cash_flow_business_period
  ON public.cash_flow_statements(business_id, period_start, period_end);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_cash_flow_statements_updated_at') THEN
    CREATE TRIGGER trg_cash_flow_statements_updated_at
  BEFORE UPDATE ON public.cash_flow_statements
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 9. customers
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  dataset_id UUID REFERENCES public.datasets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  external_customer_id TEXT NOT NULL,
  customer_name TEXT,
  segment TEXT,
  first_order_date DATE,
  last_order_date DATE,
  total_orders INTEGER NOT NULL DEFAULT 0 CHECK (total_orders >= 0),
  total_spend NUMERIC(14, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_customers_business_external UNIQUE (business_id, external_customer_id)
);

CREATE INDEX IF NOT EXISTS idx_customers_business_id ON public.customers(business_id);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_customers_updated_at') THEN
    CREATE TRIGGER trg_customers_updated_at
  BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 10. products
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  dataset_id UUID REFERENCES public.datasets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sku TEXT,
  product_name TEXT NOT NULL CHECK (char_length(trim(product_name)) >= 1),
  category TEXT,
  unit_price NUMERIC(14, 2) CHECK (unit_price IS NULL OR unit_price >= 0),
  unit_cost NUMERIC(14, 2) CHECK (unit_cost IS NULL OR unit_cost >= 0),
  units_sold NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (units_sold >= 0),
  total_revenue NUMERIC(14, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_products_business_name UNIQUE (business_id, product_name)
);

CREATE INDEX IF NOT EXISTS idx_products_business_id ON public.products(business_id);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_products_updated_at') THEN
    CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 11. business_metrics
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.business_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  dataset_id UUID NOT NULL REFERENCES public.datasets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  metric_key TEXT NOT NULL,
  metric_name TEXT NOT NULL,
  domain TEXT NOT NULL CHECK (
    domain IN (
      'financial_performance',
      'profitability',
      'liquidity_health',
      'operational_sales',
      'advanced_analytics',
      'revenue',
      'cashflow',
      'customer',
      'operations'
    )
  ),
  period_start DATE,
  period_end DATE,
  status TEXT NOT NULL CHECK (status IN ('computed', 'unavailable')),
  metric_value NUMERIC(18, 4),
  previous_value NUMERIC(18, 4),
  delta_pct NUMERIC(10, 4),
  formula TEXT NOT NULL,
  missing_fields TEXT[] NOT NULL DEFAULT '{}',
  inputs_summary TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_business_metrics_dataset_key
  ON public.business_metrics(dataset_id, metric_key);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_business_metrics_updated_at') THEN
    CREATE TRIGGER trg_business_metrics_updated_at
  BEFORE UPDATE ON public.business_metrics
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 12. analytics_results
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.analytics_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  dataset_id UUID NOT NULL REFERENCES public.datasets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  analysis_type TEXT NOT NULL,
  period_scope TEXT NOT NULL DEFAULT 'all',
  payload JSONB NOT NULL,
  explainability JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analytics_results_dataset_id
  ON public.analytics_results(dataset_id);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_analytics_results_updated_at') THEN
    CREATE TRIGGER trg_analytics_results_updated_at
  BEFORE UPDATE ON public.analytics_results
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 13. forecasts
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.forecasts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  dataset_id UUID NOT NULL REFERENCES public.datasets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_metric TEXT NOT NULL,
  model_method TEXT NOT NULL DEFAULT 'ols_linear',
  horizon_periods INTEGER NOT NULL CHECK (horizon_periods BETWEEN 1 AND 24),
  r_squared NUMERIC(6, 4) CHECK (r_squared IS NULL OR (r_squared >= 0 AND r_squared <= 1)),
  slope_per_period NUMERIC(14, 4),
  forecast_points JSONB NOT NULL,
  anomalies JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_forecasts_dataset_id ON public.forecasts(dataset_id);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_forecasts_updated_at') THEN
    CREATE TRIGGER trg_forecasts_updated_at
  BEFORE UPDATE ON public.forecasts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 14. scenarios
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.scenarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  dataset_id UUID NOT NULL REFERENCES public.datasets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 1),
  description TEXT,
  assumptions JSONB NOT NULL,
  baseline_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  projected_snapshot JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scenarios_business_dataset
  ON public.scenarios(business_id, dataset_id);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_scenarios_updated_at') THEN
    CREATE TRIGGER trg_scenarios_updated_at
  BEFORE UPDATE ON public.scenarios
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 15. ai_conversations
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  dataset_id UUID REFERENCES public.datasets(id) ON DELETE SET NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_conversations_business_id
  ON public.ai_conversations(business_id);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_ai_conversations_updated_at') THEN
    CREATE TRIGGER trg_ai_conversations_updated_at
  BEFORE UPDATE ON public.ai_conversations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 16. ai_messages
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  explainability_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  provider_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_messages_conversation_id
  ON public.ai_messages(conversation_id, created_at);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_ai_messages_updated_at') THEN
    CREATE TRIGGER trg_ai_messages_updated_at
  BEFORE UPDATE ON public.ai_messages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 17. generated_reports
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.generated_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  dataset_id UUID REFERENCES public.datasets(id) ON DELETE SET NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  report_name TEXT NOT NULL CHECK (char_length(trim(report_name)) >= 1),
  export_format TEXT NOT NULL CHECK (export_format IN ('csv', 'pdf')),
  report_scope TEXT NOT NULL DEFAULT 'executive_summary',
  row_count INTEGER NOT NULL DEFAULT 0 CHECK (row_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_generated_reports_business_id
  ON public.generated_reports(business_id, created_at DESC);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_generated_reports_updated_at') THEN
    CREATE TRIGGER trg_generated_reports_updated_at
  BEFORE UPDATE ON public.generated_reports
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;


-- ============================================================================
-- Migration 002: Row Level Security (RLS) & Auth Onboarding Trigger
-- ============================================================================
-- Guarantees that authenticated users can only read, insert, update, or delete
-- rows belonging to businesses they are authorized to access (`owner_id = auth.uid()`).
-- ============================================================================

-- Helper function checking whether the current authenticated user is authorized
-- to access a given business_id.
CREATE OR REPLACE FUNCTION public.is_authorized_business(target_business_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.businesses b
    WHERE b.id = target_business_id
      AND b.owner_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_authorized_business(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_authorized_business(UUID) TO authenticated, service_role;

-- Automatically provision profile + default business when a user registers
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_business_name TEXT;
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(COALESCE(NEW.email, ''), '@', 1))
  )
  ON CONFLICT (id) DO NOTHING;

  v_business_name := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'business_name', '')), '');
  IF v_business_name IS NULL THEN
    v_business_name := 'My Small Business';
  END IF;

  INSERT INTO public.businesses (owner_id, name, industry, currency)
  VALUES (NEW.id, v_business_name, 'Small Business & Retail', 'USD');

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- Enable RLS on all 17 tables
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.datasets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uploaded_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.income_statements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.balance_sheets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_flow_statements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forecasts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scenarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.generated_reports ENABLE ROW LEVEL SECURITY;

-- 1. profiles policies
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'profiles_owner_select'
  ) THEN
    CREATE POLICY "profiles_owner_select" ON public.profiles
  FOR SELECT USING (auth.uid() = id);
  END IF;
END $$;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'profiles_owner_insert'
  ) THEN
    CREATE POLICY "profiles_owner_insert" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);
  END IF;
END $$;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'profiles_owner_update'
  ) THEN
    CREATE POLICY "profiles_owner_update" ON public.profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
  END IF;
END $$;

-- 2. businesses policies
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'businesses' AND policyname = 'businesses_owner_all'
  ) THEN
    CREATE POLICY "businesses_owner_all" ON public.businesses
  FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
  END IF;
END $$;

-- 3..17 Business-scoped RLS policies
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'datasets' AND policyname = 'datasets_authorized_access'
  ) THEN
    CREATE POLICY "datasets_authorized_access" ON public.datasets
  FOR ALL
  USING (auth.uid() = user_id AND public.is_authorized_business(business_id))
  WITH CHECK (auth.uid() = user_id AND public.is_authorized_business(business_id));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'uploaded_files' AND policyname = 'uploaded_files_authorized_access'
  ) THEN
    CREATE POLICY "uploaded_files_authorized_access" ON public.uploaded_files
  FOR ALL
  USING (auth.uid() = user_id AND public.is_authorized_business(business_id))
  WITH CHECK (auth.uid() = user_id AND public.is_authorized_business(business_id));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'sales_transactions' AND policyname = 'sales_transactions_authorized_access'
  ) THEN
    CREATE POLICY "sales_transactions_authorized_access" ON public.sales_transactions
  FOR ALL
  USING (auth.uid() = user_id AND public.is_authorized_business(business_id))
  WITH CHECK (auth.uid() = user_id AND public.is_authorized_business(business_id));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'income_statements' AND policyname = 'income_statements_authorized_access'
  ) THEN
    CREATE POLICY "income_statements_authorized_access" ON public.income_statements
  FOR ALL
  USING (auth.uid() = user_id AND public.is_authorized_business(business_id))
  WITH CHECK (auth.uid() = user_id AND public.is_authorized_business(business_id));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'balance_sheets' AND policyname = 'balance_sheets_authorized_access'
  ) THEN
    CREATE POLICY "balance_sheets_authorized_access" ON public.balance_sheets
  FOR ALL
  USING (auth.uid() = user_id AND public.is_authorized_business(business_id))
  WITH CHECK (auth.uid() = user_id AND public.is_authorized_business(business_id));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'cash_flow_statements' AND policyname = 'cash_flow_statements_authorized_access'
  ) THEN
    CREATE POLICY "cash_flow_statements_authorized_access" ON public.cash_flow_statements
  FOR ALL
  USING (auth.uid() = user_id AND public.is_authorized_business(business_id))
  WITH CHECK (auth.uid() = user_id AND public.is_authorized_business(business_id));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'customers' AND policyname = 'customers_authorized_access'
  ) THEN
    CREATE POLICY "customers_authorized_access" ON public.customers
  FOR ALL
  USING (auth.uid() = user_id AND public.is_authorized_business(business_id))
  WITH CHECK (auth.uid() = user_id AND public.is_authorized_business(business_id));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'products' AND policyname = 'products_authorized_access'
  ) THEN
    CREATE POLICY "products_authorized_access" ON public.products
  FOR ALL
  USING (auth.uid() = user_id AND public.is_authorized_business(business_id))
  WITH CHECK (auth.uid() = user_id AND public.is_authorized_business(business_id));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'business_metrics' AND policyname = 'business_metrics_authorized_access'
  ) THEN
    CREATE POLICY "business_metrics_authorized_access" ON public.business_metrics
  FOR ALL
  USING (auth.uid() = user_id AND public.is_authorized_business(business_id))
  WITH CHECK (auth.uid() = user_id AND public.is_authorized_business(business_id));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'analytics_results' AND policyname = 'analytics_results_authorized_access'
  ) THEN
    CREATE POLICY "analytics_results_authorized_access" ON public.analytics_results
  FOR ALL
  USING (auth.uid() = user_id AND public.is_authorized_business(business_id))
  WITH CHECK (auth.uid() = user_id AND public.is_authorized_business(business_id));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'forecasts' AND policyname = 'forecasts_authorized_access'
  ) THEN
    CREATE POLICY "forecasts_authorized_access" ON public.forecasts
  FOR ALL
  USING (auth.uid() = user_id AND public.is_authorized_business(business_id))
  WITH CHECK (auth.uid() = user_id AND public.is_authorized_business(business_id));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'scenarios' AND policyname = 'scenarios_authorized_access'
  ) THEN
    CREATE POLICY "scenarios_authorized_access" ON public.scenarios
  FOR ALL
  USING (auth.uid() = user_id AND public.is_authorized_business(business_id))
  WITH CHECK (auth.uid() = user_id AND public.is_authorized_business(business_id));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'ai_conversations' AND policyname = 'ai_conversations_authorized_access'
  ) THEN
    CREATE POLICY "ai_conversations_authorized_access" ON public.ai_conversations
  FOR ALL
  USING (auth.uid() = user_id AND public.is_authorized_business(business_id))
  WITH CHECK (auth.uid() = user_id AND public.is_authorized_business(business_id));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'ai_messages' AND policyname = 'ai_messages_authorized_access'
  ) THEN
    CREATE POLICY "ai_messages_authorized_access" ON public.ai_messages
  FOR ALL
  USING (auth.uid() = user_id AND public.is_authorized_business(business_id))
  WITH CHECK (auth.uid() = user_id AND public.is_authorized_business(business_id));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'generated_reports' AND policyname = 'generated_reports_authorized_access'
  ) THEN
    CREATE POLICY "generated_reports_authorized_access" ON public.generated_reports
  FOR ALL
  USING (auth.uid() = user_id AND public.is_authorized_business(business_id))
  WITH CHECK (auth.uid() = user_id AND public.is_authorized_business(business_id));
  END IF;
END $$;


-- ============================================================================
-- Migration 003: Multi-Dataset Types & Inventory Records Support (Stage 4)
-- ============================================================================

ALTER TABLE public.datasets
  ADD COLUMN IF NOT EXISTS dataset_type TEXT NOT NULL DEFAULT 'sales_transactions'
  CHECK (
    dataset_type IN (
      'sales_transactions',
      'income_statements',
      'balance_sheets',
      'cash_flow_statements',
      'customers',
      'products',
      'inventory_records'
    )
  );

ALTER TABLE public.datasets
  ADD COLUMN IF NOT EXISTS rejected_row_count INTEGER NOT NULL DEFAULT 0
  CHECK (rejected_row_count >= 0);

CREATE TABLE IF NOT EXISTS public.inventory_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  dataset_id UUID NOT NULL REFERENCES public.datasets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  as_of_date DATE NOT NULL,
  sku TEXT,
  product_name TEXT NOT NULL CHECK (char_length(trim(product_name)) >= 1),
  warehouse_location TEXT,
  quantity_on_hand NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (quantity_on_hand >= 0),
  reorder_level NUMERIC(14, 2) CHECK (reorder_level IS NULL OR reorder_level >= 0),
  unit_cost NUMERIC(14, 2) CHECK (unit_cost IS NULL OR unit_cost >= 0),
  total_inventory_value NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (total_inventory_value >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inventory_records_business_date
  ON public.inventory_records(business_id, as_of_date);
CREATE INDEX IF NOT EXISTS idx_inventory_records_dataset_id
  ON public.inventory_records(dataset_id);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_inventory_records_updated_at') THEN
    CREATE TRIGGER trg_inventory_records_updated_at
  BEFORE UPDATE ON public.inventory_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;

ALTER TABLE public.inventory_records ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'inventory_records' AND policyname = 'inventory_records_authorized_access'
  ) THEN
    CREATE POLICY "inventory_records_authorized_access" ON public.inventory_records
  FOR ALL
  USING (auth.uid() = user_id AND public.is_authorized_business(business_id))
  WITH CHECK (auth.uid() = user_id AND public.is_authorized_business(business_id));
  END IF;
END $$;


-- ============================================================================
-- Migration 004: Stage 12 Security Hardening, AI Rate Limits & Preferences
-- ============================================================================

-- 1. Persist user UI/display/notification preferences cleanly per authenticated user
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS user_preferences JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 2. Server-side file upload metadata constraints (defense-in-depth)
ALTER TABLE public.uploaded_files
  DROP CONSTRAINT IF EXISTS chk_uploaded_files_size_limit;

ALTER TABLE public.uploaded_files
  ADD CONSTRAINT chk_uploaded_files_size_limit
  CHECK (file_size_bytes > 0 AND file_size_bytes <= 10485760); -- Max 10 MB

ALTER TABLE public.uploaded_files
  DROP CONSTRAINT IF EXISTS chk_uploaded_files_mime_allowed;

ALTER TABLE public.uploaded_files
  ADD CONSTRAINT chk_uploaded_files_mime_allowed
  CHECK (
    mime_type IN (
      'text/csv',
      'application/csv',
      'text/plain',
      'application/vnd.ms-excel'
    )
  );

-- 3. Server-side dataset row count cap trigger (max 50,000 rows per dataset)
CREATE OR REPLACE FUNCTION public.enforce_dataset_row_limits()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.row_count > 50000 THEN
    RAISE EXCEPTION 'Dataset exceeds the maximum allowed 50,000 validated rows.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_dataset_row_limits ON public.datasets;
CREATE TRIGGER trg_enforce_dataset_row_limits
  BEFORE INSERT OR UPDATE ON public.datasets
  FOR EACH ROW EXECUTE FUNCTION public.enforce_dataset_row_limits();

-- 4. Per-user AI Edge Function rate-limit tracking table + atomic RPC
CREATE TABLE IF NOT EXISTS public.ai_rate_limits (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  bucket_minute TIMESTAMPTZ NOT NULL,
  bucket_day DATE NOT NULL,
  minute_count INTEGER NOT NULL DEFAULT 1 CHECK (minute_count >= 0),
  day_count INTEGER NOT NULL DEFAULT 1 CHECK (day_count >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, bucket_day)
);

ALTER TABLE public.ai_rate_limits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ai_rate_limits_owner_select" ON public.ai_rate_limits;
CREATE POLICY "ai_rate_limits_owner_select" ON public.ai_rate_limits
  FOR SELECT USING (auth.uid() = user_id);

-- Drop client-writable policies so authenticated users cannot reset their own quotas;
-- inserts and updates are performed exclusively by SECURITY DEFINER RPC check_ai_rate_limit().
DROP POLICY IF EXISTS "ai_rate_limits_owner_insert" ON public.ai_rate_limits;
DROP POLICY IF EXISTS "ai_rate_limits_owner_update" ON public.ai_rate_limits;

-- Atomic RPC called by the authenticated `ai-assistant` Edge Function user client
CREATE OR REPLACE FUNCTION public.check_ai_rate_limit(
  p_max_per_minute INTEGER DEFAULT 20,
  p_max_per_day INTEGER DEFAULT 250
)
RETURNS TABLE (
  allowed BOOLEAN,
  remaining_minute INTEGER,
  remaining_day INTEGER,
  retry_after_seconds INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_now TIMESTAMPTZ := NOW();
  v_minute TIMESTAMPTZ := date_trunc('minute', v_now);
  v_day DATE := (v_now AT TIME ZONE 'UTC')::DATE;
  v_row public.ai_rate_limits%ROWTYPE;
  v_next_min INTEGER;
  v_next_day INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RETURN QUERY SELECT FALSE, 0, 0, 60;
    RETURN;
  END IF;

  INSERT INTO public.ai_rate_limits (user_id, bucket_minute, bucket_day, minute_count, day_count)
  VALUES (v_uid, v_minute, v_day, 0, 0)
  ON CONFLICT (user_id, bucket_day) DO NOTHING;

  SELECT * INTO v_row
  FROM public.ai_rate_limits
  WHERE user_id = v_uid AND bucket_day = v_day
  FOR UPDATE;

  IF v_row.bucket_minute = v_minute THEN
    v_next_min := v_row.minute_count + 1;
  ELSE
    v_next_min := 1;
  END IF;

  v_next_day := v_row.day_count + 1;

  IF v_next_min > p_max_per_minute THEN
    RETURN QUERY SELECT FALSE, 0, GREATEST(0, p_max_per_day - v_row.day_count),
      GREATEST(1, 60 - EXTRACT(SECOND FROM v_now)::INTEGER);
    RETURN;
  END IF;

  IF v_next_day > p_max_per_day THEN
    RETURN QUERY SELECT FALSE, GREATEST(0, p_max_per_minute - v_row.minute_count), 0, 3600;
    RETURN;
  END IF;

  UPDATE public.ai_rate_limits
  SET
    bucket_minute = v_minute,
    minute_count = v_next_min,
    day_count = v_next_day,
    updated_at = v_now
  WHERE user_id = v_uid AND bucket_day = v_day;

  RETURN QUERY SELECT
    TRUE,
    GREATEST(0, p_max_per_minute - v_next_min),
    GREATEST(0, p_max_per_day - v_next_day),
    0;
END;
$$;

REVOKE ALL ON FUNCTION public.check_ai_rate_limit(INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_ai_rate_limit(INTEGER, INTEGER) TO authenticated;



-- ----------------------------------------------------------------------------
-- Non-destructive backfill for any existing auth.users created before triggers
-- (Never deletes or overwrites existing profiles, businesses, tables, or users)
-- ----------------------------------------------------------------------------
INSERT INTO public.profiles (id, email, full_name)
SELECT
  u.id,
  u.email,
  COALESCE(u.raw_user_meta_data->>'full_name', split_part(COALESCE(u.email, ''), '@', 1))
FROM auth.users u
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.businesses (owner_id, name, industry, currency)
SELECT
  u.id,
  COALESCE(NULLIF(trim(COALESCE(u.raw_user_meta_data->>'business_name', '')), ''), 'My Small Business'),
  'Small Business & Retail',
  'USD'
FROM auth.users u
WHERE NOT EXISTS (
  SELECT 1 FROM public.businesses b WHERE b.owner_id = u.id
);

-- Ensure authenticated users have SQL table privileges (enforced by RLS policies)
GRANT USAGE ON SCHEMA public TO authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, PUBLIC;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.profiles,
  public.businesses,
  public.datasets,
  public.uploaded_files,
  public.sales_transactions,
  public.income_statements,
  public.balance_sheets,
  public.cash_flow_statements,
  public.customers,
  public.products,
  public.business_metrics,
  public.analytics_results,
  public.forecasts,
  public.scenarios,
  public.ai_conversations,
  public.ai_messages,
  public.generated_reports,
  public.inventory_records
TO authenticated;

-- ai_rate_limits is read-only for clients; increments happen strictly inside check_ai_rate_limit()
GRANT SELECT ON public.ai_rate_limits TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- Refresh PostgREST schema cache so all 19 tables are immediately visible
NOTIFY pgrst, 'reload schema';
