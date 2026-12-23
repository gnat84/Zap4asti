-- ====================================================================
-- Migration 038: CCTV Switches, Antennas/Radio Bridges & Extra Fields
-- ====================================================================

ALTER TABLE public.cctv_recorders
  ADD COLUMN IF NOT EXISTS serial_number TEXT NOT NULL DEFAULT '';

ALTER TABLE public.cctv_recorders
  ADD COLUMN IF NOT EXISTS channels_total INTEGER NULL;

ALTER TABLE public.cctv_cameras
  ADD COLUMN IF NOT EXISTS power_connection TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS public.cctv_switches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  object_id UUID NOT NULL REFERENCES public.cctv_objects(id) ON DELETE CASCADE,
  workshop_id UUID NOT NULL REFERENCES public.workshops(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  ip_address TEXT NOT NULL DEFAULT '',
  model TEXT NOT NULL DEFAULT '',
  ports_info TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NULL,
  updated_by TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cctv_switches_object
  ON public.cctv_switches(object_id, sort_order, name);

CREATE INDEX IF NOT EXISTS idx_cctv_switches_workshop
  ON public.cctv_switches(workshop_id);

CREATE TABLE IF NOT EXISTS public.cctv_antennas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  object_id UUID NOT NULL REFERENCES public.cctv_objects(id) ON DELETE CASCADE,
  workshop_id UUID NOT NULL REFERENCES public.workshops(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  role_type TEXT NOT NULL DEFAULT '',
  ip_address TEXT NOT NULL DEFAULT '',
  model TEXT NOT NULL DEFAULT '',
  direction_link TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NULL,
  updated_by TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cctv_antennas_object
  ON public.cctv_antennas(object_id, sort_order, name);

CREATE INDEX IF NOT EXISTS idx_cctv_antennas_workshop
  ON public.cctv_antennas(workshop_id);

-- RLS for cctv_switches
ALTER TABLE public.cctv_switches ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "cctv_switches_select" ON public.cctv_switches;
CREATE POLICY "cctv_switches_select" ON public.cctv_switches
  FOR SELECT TO authenticated
  USING (public.can_soft_delete_in_workshop(workshop_id));

DROP POLICY IF EXISTS "cctv_switches_insert" ON public.cctv_switches;
CREATE POLICY "cctv_switches_insert" ON public.cctv_switches
  FOR INSERT TO authenticated
  WITH CHECK (public.can_soft_delete_in_workshop(workshop_id));

DROP POLICY IF EXISTS "cctv_switches_update" ON public.cctv_switches;
CREATE POLICY "cctv_switches_update" ON public.cctv_switches
  FOR UPDATE TO authenticated
  USING (public.can_soft_delete_in_workshop(workshop_id))
  WITH CHECK (public.can_soft_delete_in_workshop(workshop_id));

DROP POLICY IF EXISTS "cctv_switches_delete" ON public.cctv_switches;
CREATE POLICY "cctv_switches_delete" ON public.cctv_switches
  FOR DELETE TO authenticated
  USING (public.can_soft_delete_in_workshop(workshop_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.cctv_switches TO authenticated;

-- RLS for cctv_antennas
ALTER TABLE public.cctv_antennas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "cctv_antennas_select" ON public.cctv_antennas;
CREATE POLICY "cctv_antennas_select" ON public.cctv_antennas
  FOR SELECT TO authenticated
  USING (public.can_soft_delete_in_workshop(workshop_id));

DROP POLICY IF EXISTS "cctv_antennas_insert" ON public.cctv_antennas;
CREATE POLICY "cctv_antennas_insert" ON public.cctv_antennas
  FOR INSERT TO authenticated
  WITH CHECK (public.can_soft_delete_in_workshop(workshop_id));

DROP POLICY IF EXISTS "cctv_antennas_update" ON public.cctv_antennas;
CREATE POLICY "cctv_antennas_update" ON public.cctv_antennas
  FOR UPDATE TO authenticated
  USING (public.can_soft_delete_in_workshop(workshop_id))
  WITH CHECK (public.can_soft_delete_in_workshop(workshop_id));

DROP POLICY IF EXISTS "cctv_antennas_delete" ON public.cctv_antennas;
CREATE POLICY "cctv_antennas_delete" ON public.cctv_antennas
  FOR DELETE TO authenticated
  USING (public.can_soft_delete_in_workshop(workshop_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.cctv_antennas TO authenticated;

-- Audit triggers
DROP TRIGGER IF EXISTS trg_cctv_switches_audit ON public.cctv_switches;
CREATE TRIGGER trg_cctv_switches_audit
  BEFORE INSERT OR UPDATE ON public.cctv_switches
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_func();

DROP TRIGGER IF EXISTS trg_cctv_antennas_audit ON public.cctv_antennas;
CREATE TRIGGER trg_cctv_antennas_audit
  BEFORE INSERT OR UPDATE ON public.cctv_antennas
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_func();

NOTIFY pgrst, 'reload schema';
