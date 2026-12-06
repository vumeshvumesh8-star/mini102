-- ============================================================================
-- Migration 001: Initial Schema (17 PostgreSQL Tables)
-- Project: ClarionBI — Explainable Generative AI BI & Decision Support System
-- ============================================================================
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
  BEFORE UPDATE ON public.income_statements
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
