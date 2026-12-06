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
