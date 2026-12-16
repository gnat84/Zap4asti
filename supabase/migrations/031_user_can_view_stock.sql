-- ====================================================================
-- Migration 031: Per-user permission to view "Склад" (Google Sheet)
-- ====================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS can_view_stock BOOLEAN NOT NULL DEFAULT false;

-- Update admin_update_user to support new_can_view_stock
DROP FUNCTION IF EXISTS public.admin_update_user(UUID, TEXT, TEXT, TEXT, TEXT, UUID[]);

CREATE OR REPLACE FUNCTION public.admin_update_user(
  target_user_id UUID,
  new_first_name TEXT DEFAULT NULL,
  new_last_name TEXT DEFAULT NULL,
  new_email TEXT DEFAULT NULL,
  new_role TEXT DEFAULT NULL,
  new_responsible_workshop_ids UUID[] DEFAULT NULL,
  new_can_view_stock BOOLEAN DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $body$
DECLARE
  resolved_role TEXT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Access denied: only administrators can edit users';
  END IF;

  SELECT COALESCE(NULLIF(new_role, ''), role)
  INTO resolved_role
  FROM public.profiles
  WHERE id = target_user_id;

  IF resolved_role IS NULL THEN
    RAISE EXCEPTION 'User profile not found';
  END IF;

  IF resolved_role NOT IN ('admin', 'responsible', 'user') THEN
    RAISE EXCEPTION 'Invalid role: %', resolved_role;
  END IF;

  UPDATE public.profiles
  SET
    first_name = new_first_name,
    last_name = new_last_name,
    role = resolved_role,
    responsible_workshop_ids = CASE
      WHEN resolved_role = 'responsible' THEN COALESCE(new_responsible_workshop_ids, responsible_workshop_ids, '{}'::uuid[])
      ELSE '{}'::uuid[]
    END,
    can_view_stock = COALESCE(new_can_view_stock, can_view_stock)
  WHERE id = target_user_id;

  IF new_email IS NOT NULL AND new_email <> '' THEN
    UPDATE public.profiles SET email = new_email WHERE id = target_user_id;
    UPDATE auth.users SET email = new_email WHERE id = target_user_id;
  END IF;
END;
$body$;

GRANT EXECUTE ON FUNCTION public.admin_update_user(UUID, TEXT, TEXT, TEXT, TEXT, UUID[], BOOLEAN) TO authenticated;

NOTIFY pgrst, 'reload schema';
