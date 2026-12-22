-- ====================================================================
-- Migration 034: Video Surveillance ("Видеонаблюдение") Objects & Cameras
-- ====================================================================

CREATE TABLE IF NOT EXISTS public.cctv_objects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workshop_id UUID NOT NULL REFERENCES public.workshops(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NULL,
  updated_by TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cctv_objects_workshop
  ON public.cctv_objects(workshop_id, sort_order, name);

CREATE TABLE IF NOT EXISTS public.cctv_cameras (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  object_id UUID NOT NULL REFERENCES public.cctv_objects(id) ON DELETE CASCADE,
  workshop_id UUID NOT NULL REFERENCES public.workshops(id) ON DELETE CASCADE,
  camera_number TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  ip_address TEXT NOT NULL DEFAULT '',
  camera_model TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NULL,
  updated_by TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cctv_cameras_object
  ON public.cctv_cameras(object_id, sort_order, camera_number);

CREATE INDEX IF NOT EXISTS idx_cctv_cameras_workshop
  ON public.cctv_cameras(workshop_id);

-- RLS for cctv_objects
ALTER TABLE public.cctv_objects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "cctv_objects_select" ON public.cctv_objects;
CREATE POLICY "cctv_objects_select" ON public.cctv_objects
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "cctv_objects_insert" ON public.cctv_objects;
CREATE POLICY "cctv_objects_insert" ON public.cctv_objects
  FOR INSERT TO authenticated
  WITH CHECK (public.can_modify_workshop_items(workshop_id));

DROP POLICY IF EXISTS "cctv_objects_update" ON public.cctv_objects;
CREATE POLICY "cctv_objects_update" ON public.cctv_objects
  FOR UPDATE TO authenticated
  USING (public.can_modify_workshop_items(workshop_id))
  WITH CHECK (public.can_modify_workshop_items(workshop_id));

DROP POLICY IF EXISTS "cctv_objects_delete" ON public.cctv_objects;
CREATE POLICY "cctv_objects_delete" ON public.cctv_objects
  FOR DELETE TO authenticated
  USING (public.can_soft_delete_in_workshop(workshop_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.cctv_objects TO authenticated;

-- RLS for cctv_cameras
ALTER TABLE public.cctv_cameras ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "cctv_cameras_select" ON public.cctv_cameras;
CREATE POLICY "cctv_cameras_select" ON public.cctv_cameras
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "cctv_cameras_insert" ON public.cctv_cameras;
CREATE POLICY "cctv_cameras_insert" ON public.cctv_cameras
  FOR INSERT TO authenticated
  WITH CHECK (public.can_modify_workshop_items(workshop_id));

DROP POLICY IF EXISTS "cctv_cameras_update" ON public.cctv_cameras;
CREATE POLICY "cctv_cameras_update" ON public.cctv_cameras
  FOR UPDATE TO authenticated
  USING (public.can_modify_workshop_items(workshop_id))
  WITH CHECK (public.can_modify_workshop_items(workshop_id));

DROP POLICY IF EXISTS "cctv_cameras_delete" ON public.cctv_cameras;
CREATE POLICY "cctv_cameras_delete" ON public.cctv_cameras
  FOR DELETE TO authenticated
  USING (public.can_soft_delete_in_workshop(workshop_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.cctv_cameras TO authenticated;

-- Audit triggers
DROP TRIGGER IF EXISTS trg_cctv_objects_audit ON public.cctv_objects;
CREATE TRIGGER trg_cctv_objects_audit
  BEFORE INSERT OR UPDATE ON public.cctv_objects
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_func();

DROP TRIGGER IF EXISTS trg_cctv_cameras_audit ON public.cctv_cameras;
CREATE TRIGGER trg_cctv_cameras_audit
  BEFORE INSERT OR UPDATE ON public.cctv_cameras
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_func();

NOTIFY pgrst, 'reload schema';
