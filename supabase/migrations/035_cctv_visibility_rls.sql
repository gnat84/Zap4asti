-- ====================================================================
-- Migration 035: Restrict CCTV ("Видеонаблюдение") visibility to admins & responsible
-- ====================================================================

CREATE OR REPLACE FUNCTION public.can_view_cctv()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $body$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND is_active = true
      AND role IN ('admin', 'responsible')
  );
$body$;

GRANT EXECUTE ON FUNCTION public.can_view_cctv() TO authenticated;

-- Restrict SELECT on cctv_objects and cctv_cameras to active admin & responsible
DROP POLICY IF EXISTS "cctv_objects_select" ON public.cctv_objects;
CREATE POLICY "cctv_objects_select" ON public.cctv_objects
  FOR SELECT TO authenticated
  USING (public.can_view_cctv());

DROP POLICY IF EXISTS "cctv_cameras_select" ON public.cctv_cameras;
CREATE POLICY "cctv_cameras_select" ON public.cctv_cameras
  FOR SELECT TO authenticated
  USING (public.can_view_cctv());

-- Restrict INSERT/UPDATE on cctv_objects and cctv_cameras to admin or assigned responsible
DROP POLICY IF EXISTS "cctv_objects_insert" ON public.cctv_objects;
CREATE POLICY "cctv_objects_insert" ON public.cctv_objects
  FOR INSERT TO authenticated
  WITH CHECK (public.can_soft_delete_in_workshop(workshop_id));

DROP POLICY IF EXISTS "cctv_objects_update" ON public.cctv_objects;
CREATE POLICY "cctv_objects_update" ON public.cctv_objects
  FOR UPDATE TO authenticated
  USING (public.can_soft_delete_in_workshop(workshop_id))
  WITH CHECK (public.can_soft_delete_in_workshop(workshop_id));

DROP POLICY IF EXISTS "cctv_cameras_insert" ON public.cctv_cameras;
CREATE POLICY "cctv_cameras_insert" ON public.cctv_cameras
  FOR INSERT TO authenticated
  WITH CHECK (public.can_soft_delete_in_workshop(workshop_id));

DROP POLICY IF EXISTS "cctv_cameras_update" ON public.cctv_cameras;
CREATE POLICY "cctv_cameras_update" ON public.cctv_cameras
  FOR UPDATE TO authenticated
  USING (public.can_soft_delete_in_workshop(workshop_id))
  WITH CHECK (public.can_soft_delete_in_workshop(workshop_id));

NOTIFY pgrst, 'reload schema';
