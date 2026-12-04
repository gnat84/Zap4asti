-- ====================================================================
-- Migration 024: UPS Battery Placement (internal vs external block)
-- ====================================================================

ALTER TABLE public.parts
  ADD COLUMN IF NOT EXISTS battery_placement TEXT NULL;

DO $$ BEGIN
  ALTER TABLE public.parts
    ADD CONSTRAINT parts_battery_placement_check
    CHECK (battery_placement IS NULL OR battery_placement IN ('internal', 'external_block'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
