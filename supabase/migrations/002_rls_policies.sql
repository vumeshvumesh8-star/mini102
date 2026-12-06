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
