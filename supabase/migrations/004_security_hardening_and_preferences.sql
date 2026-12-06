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

DROP POLICY IF EXISTS "ai_rate_limits_owner_insert" ON public.ai_rate_limits;
CREATE POLICY "ai_rate_limits_owner_insert" ON public.ai_rate_limits
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "ai_rate_limits_owner_update" ON public.ai_rate_limits;
CREATE POLICY "ai_rate_limits_owner_update" ON public.ai_rate_limits
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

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
