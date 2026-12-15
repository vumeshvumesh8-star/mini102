-- ============================================================================
-- Migration 005: Authenticated Table Privileges & Businesses Trigger Repair
-- Safe, non-destructive repair ensuring RLS-protected tables are accessible
-- to authenticated users (and blocked for anon/PUBLIC) and trg_businesses_updated_at
-- is intact.
-- ============================================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_businesses_updated_at') THEN
    CREATE TRIGGER trg_businesses_updated_at
      BEFORE UPDATE ON public.businesses
      FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;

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

-- ai_rate_limits writes are restricted to SECURITY DEFINER RPC check_ai_rate_limit()
GRANT SELECT ON public.ai_rate_limits TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

NOTIFY pgrst, 'reload schema';
