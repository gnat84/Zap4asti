-- ====================================================================
-- Migration 022: Part Model, UPS Battery Tracking & Battery Thresholds
-- ====================================================================

-- 1. Add model and UPS battery fields to parts
ALTER TABLE public.parts ADD COLUMN IF NOT EXISTS model TEXT NULL;
ALTER TABLE public.parts ADD COLUMN IF NOT EXISTS is_ups BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.parts ADD COLUMN IF NOT EXISTS battery_model TEXT NULL;
ALTER TABLE public.parts ADD COLUMN IF NOT EXISTS battery_size TEXT NULL;
ALTER TABLE public.parts ADD COLUMN IF NOT EXISTS battery_count INTEGER NULL;
ALTER TABLE public.parts ADD COLUMN IF NOT EXISTS battery_replacements JSONB NULL;
ALTER TABLE public.parts ADD COLUMN IF NOT EXISTS battery_measurements JSONB NULL;

CREATE INDEX IF NOT EXISTS idx_parts_is_ups ON public.parts(is_ups);

-- 2. Application settings table (used for admin-configurable battery capacity ranges)
CREATE TABLE IF NOT EXISTS public.app_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_by UUID NULL,
  updated_at TIMESTAMPTZ DEFAULT now()
);

INSERT INTO public.app_settings (key, value)
VALUES ('battery_thresholds', '{"good_min": 30, "bad_min": 20}'::jsonb)
ON CONFLICT (key) DO NOTHING;

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "app_settings_select" ON public.app_settings;
CREATE POLICY "app_settings_select" ON public.app_settings
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "app_settings_insert" ON public.app_settings;
CREATE POLICY "app_settings_insert" ON public.app_settings
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "app_settings_update" ON public.app_settings;
CREATE POLICY "app_settings_update" ON public.app_settings
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

GRANT SELECT, INSERT, UPDATE ON public.app_settings TO authenticated;
