-- ====================================================================
-- Migration 023: User Deactivation (without deletion)
-- ====================================================================

-- 1. Add is_active and deactivated_at to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS deactivated_at TIMESTAMPTZ NULL;

-- 2. Update is_admin() so deactivated admins lose admin privileges
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $body$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin' AND is_active = true
  );
$body$;

GRANT EXECUTE ON FUNCTION public.is_admin TO authenticated, anon;

-- 3. Update handle_new_user() to ensure is_active defaults to true
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $body$
BEGIN
  INSERT INTO public.profiles (id, email, role, first_name, last_name, is_active)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    'user',
    NEW.raw_user_meta_data->>'first_name',
    NEW.raw_user_meta_data->>'last_name',
    true
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    first_name = COALESCE(EXCLUDED.first_name, public.profiles.first_name),
    last_name = COALESCE(EXCLUDED.last_name, public.profiles.last_name);
  RETURN NEW;
END;
$body$;

-- 4. RPC function to activate or deactivate a user (admin only)
CREATE OR REPLACE FUNCTION public.set_user_active_status(
  target_user_id UUID,
  active BOOLEAN
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $body$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Access denied: only active administrators can change user status';
  END IF;

  IF target_user_id = auth.uid() AND NOT active THEN
    RAISE EXCEPTION 'Cannot deactivate your own account';
  END IF;

  UPDATE public.profiles
  SET
    is_active = active,
    deactivated_at = CASE WHEN active THEN NULL ELSE now() END
  WHERE id = target_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User profile not found';
  END IF;

  -- Sync ban status with Supabase Auth (auth.users) if supported
  BEGIN
    IF active THEN
      UPDATE auth.users
      SET banned_until = NULL
      WHERE id = target_user_id;
    ELSE
      UPDATE auth.users
      SET banned_until = '2999-12-31 23:59:59+00'::timestamptz
      WHERE id = target_user_id;

      DELETE FROM auth.refresh_tokens WHERE user_id::text = target_user_id::text;
    END IF;
  EXCEPTION WHEN undefined_column OR undefined_table OR datatype_mismatch THEN
    -- Fallback cleanly if auth schema differs; profiles.is_active still blocks access
    NULL;
  END;
END;
$body$;

GRANT EXECUTE ON FUNCTION public.set_user_active_status TO authenticated;
