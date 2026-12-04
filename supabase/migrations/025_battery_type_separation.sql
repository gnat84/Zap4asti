-- ====================================================================
-- Migration 025: Separate UPS and Battery (Батарейка) on parts
-- ====================================================================

ALTER TABLE public.parts
  ADD COLUMN IF NOT EXISTS is_battery BOOLEAN NOT NULL DEFAULT false;

DO $$ BEGIN
  ALTER TABLE public.parts
    ADD CONSTRAINT parts_ups_battery_exclusive_check
    CHECK (NOT (is_ups AND is_battery));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS idx_parts_is_battery ON public.parts(is_battery);
