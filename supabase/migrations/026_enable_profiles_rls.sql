-- ====================================================================
-- Migration 026: Re-enable RLS on public.profiles safely (no recursion)
-- Prerequisite: migrations 021_user_names_and_audit.sql and
--               023_user_deactivation.sql (for public.is_admin())
-- ====================================================================

DROP POLICY IF EXISTS "Profiles read" ON public.profiles;
DROP POLICY IF EXISTS "Profiles admin update" ON public.profiles;
DROP POLICY IF EXISTS "pr_select" ON public.profiles;
DROP POLICY IF EXISTS "pr_insert" ON public.profiles;
DROP POLICY IF EXISTS "pr_update" ON public.profiles;
DROP POLICY IF EXISTS "pr_delete" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
DROP POLICY IF EXISTS "profiles_insert_admin" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_admin" ON public.profiles;
DROP POLICY IF EXISTS "profiles_delete_admin" ON public.profiles;

REVOKE ALL ON public.profiles FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Authenticated users can read only their own profile; active admins can read all
CREATE POLICY "profiles_select_own_or_admin"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    id = (select auth.uid())
    OR (select public.is_admin())
  );

-- New profiles are normally created by handle_new_user() trigger (SECURITY DEFINER)
CREATE POLICY "profiles_insert_admin"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK ((select public.is_admin()));

CREATE POLICY "profiles_update_admin"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING ((select public.is_admin()))
  WITH CHECK ((select public.is_admin()));

CREATE POLICY "profiles_delete_admin"
  ON public.profiles
  FOR DELETE
  TO authenticated
  USING ((select public.is_admin()));
