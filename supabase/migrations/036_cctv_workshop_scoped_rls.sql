-- ====================================================================
-- Migration 036: Scope CCTV ("Видеонаблюдение") SELECT RLS to assigned workshop
-- ====================================================================

ALTER POLICY "cctv_objects_select" ON public.cctv_objects
  USING (public.can_soft_delete_in_workshop(workshop_id));

ALTER POLICY "cctv_cameras_select" ON public.cctv_cameras
  USING (public.can_soft_delete_in_workshop(workshop_id));

NOTIFY pgrst, 'reload schema';
