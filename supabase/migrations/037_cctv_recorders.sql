-- ====================================================================
-- Migration 037: Add CCTV Recorders ("Регистратор") between Objects and Cameras
-- ====================================================================

CREATE TABLE IF NOT EXISTS public.cctv_recorders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  object_id UUID NOT NULL REFERENCES public.cctv_objects(id) ON DELETE CASCADE,
  workshop_id UUID NOT NULL REFERENCES public.workshops(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  ip_address TEXT NOT NULL DEFAULT '',
  model TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NULL,
  updated_by TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cctv_recorders_object
  ON public.cctv_recorders(object_id, sort_order, name);

CREATE INDEX IF NOT EXISTS idx_cctv_recorders_workshop
  ON public.cctv_recorders(workshop_id);

ALTER TABLE public.cctv_recorders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "cctv_recorders_select" ON public.cctv_recorders;
CREATE POLICY "cctv_recorders_select" ON public.cctv_recorders
  FOR SELECT TO authenticated
  USING (public.can_soft_delete_in_workshop(workshop_id));

DROP POLICY IF EXISTS "cctv_recorders_insert" ON public.cctv_recorders;
CREATE POLICY "cctv_recorders_insert" ON public.cctv_recorders
  FOR INSERT TO authenticated
  WITH CHECK (public.can_soft_delete_in_workshop(workshop_id));

DROP POLICY IF EXISTS "cctv_recorders_update" ON public.cctv_recorders;
CREATE POLICY "cctv_recorders_update" ON public.cctv_recorders
  FOR UPDATE TO authenticated
  USING (public.can_soft_delete_in_workshop(workshop_id))
  WITH CHECK (public.can_soft_delete_in_workshop(workshop_id));

DROP POLICY IF EXISTS "cctv_recorders_delete" ON public.cctv_recorders;
CREATE POLICY "cctv_recorders_delete" ON public.cctv_recorders
  FOR DELETE TO authenticated
  USING (public.can_soft_delete_in_workshop(workshop_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.cctv_recorders TO authenticated;

DROP TRIGGER IF EXISTS trg_cctv_recorders_audit ON public.cctv_recorders;
CREATE TRIGGER trg_cctv_recorders_audit
  BEFORE INSERT OR UPDATE ON public.cctv_recorders
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_func();

-- Link cameras to recorders
ALTER TABLE public.cctv_cameras
  ADD COLUMN IF NOT EXISTS recorder_id UUID NULL REFERENCES public.cctv_recorders(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_cctv_cameras_recorder
  ON public.cctv_cameras(recorder_id, sort_order, camera_number);

-- Backfill: for any object that already has cameras without recorder_id, create a default recorder
DO $$
DECLARE
  rec RECORD;
  v_rec_id UUID;
BEGIN
  FOR rec IN
    SELECT DISTINCT c.object_id, c.workshop_id
    FROM public.cctv_cameras c
    WHERE c.recorder_id IS NULL
  LOOP
    SELECT r.id INTO v_rec_id
    FROM public.cctv_recorders r
    WHERE r.object_id = rec.object_id
    ORDER BY r.sort_order, r.created_at
    LIMIT 1;

    IF v_rec_id IS NULL THEN
      INSERT INTO public.cctv_recorders (object_id, workshop_id, name, sort_order)
      VALUES (rec.object_id, rec.workshop_id, 'Регистратор 1', 0)
      RETURNING id INTO v_rec_id;
    END IF;

    UPDATE public.cctv_cameras
    SET recorder_id = v_rec_id
    WHERE object_id = rec.object_id AND recorder_id IS NULL;
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
