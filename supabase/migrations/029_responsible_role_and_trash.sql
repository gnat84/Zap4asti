-- ====================================================================
-- Migration 029: Responsible role per workshop & 30-day Trash Bin
-- ====================================================================

-- 1. Extend profiles.role with 'responsible' and store assigned workshops
DO $$
DECLARE
  c_name TEXT;
BEGIN
  FOR c_name IN
    SELECT con.conname
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'profiles'
      AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) ILIKE '%role%'
  LOOP
    EXECUTE format('ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS %I', c_name);
  END LOOP;
END $$;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check CHECK (role IN ('admin', 'responsible', 'user'));

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS responsible_workshop_ids UUID[] NOT NULL DEFAULT '{}';

-- 2. Access helper functions (SECURITY DEFINER to avoid RLS recursion)
CREATE OR REPLACE FUNCTION public.is_responsible_for_workshop(target_workshop_id UUID)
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
      AND role = 'responsible'
      AND is_active = true
      AND target_workshop_id IS NOT NULL
      AND target_workshop_id = ANY(COALESCE(responsible_workshop_ids, '{}'::uuid[]))
  );
$body$;

CREATE OR REPLACE FUNCTION public.can_modify_workshop_items(target_workshop_id UUID)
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
      AND (
        role = 'admin'
        OR role = 'user'
        OR (
          role = 'responsible'
          AND target_workshop_id IS NOT NULL
          AND target_workshop_id = ANY(COALESCE(responsible_workshop_ids, '{}'::uuid[]))
        )
      )
  );
$body$;

CREATE OR REPLACE FUNCTION public.can_soft_delete_in_workshop(target_workshop_id UUID)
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
      AND (
        role = 'admin'
        OR (
          role = 'responsible'
          AND target_workshop_id IS NOT NULL
          AND target_workshop_id = ANY(COALESCE(responsible_workshop_ids, '{}'::uuid[]))
        )
      )
  );
$body$;

GRANT EXECUTE ON FUNCTION public.is_responsible_for_workshop(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_modify_workshop_items(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_soft_delete_in_workshop(UUID) TO authenticated;

-- 3. Update admin_update_user to support 'responsible' and workshop assignments
DROP FUNCTION IF EXISTS public.admin_update_user(UUID, TEXT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.admin_update_user(
  target_user_id UUID,
  new_first_name TEXT DEFAULT NULL,
  new_last_name TEXT DEFAULT NULL,
  new_email TEXT DEFAULT NULL,
  new_role TEXT DEFAULT NULL,
  new_responsible_workshop_ids UUID[] DEFAULT NULL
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
    END
  WHERE id = target_user_id;

  IF new_email IS NOT NULL AND new_email <> '' THEN
    UPDATE public.profiles SET email = new_email WHERE id = target_user_id;
    UPDATE auth.users SET email = new_email WHERE id = target_user_id;
  END IF;
END;
$body$;

GRANT EXECUTE ON FUNCTION public.admin_update_user(UUID, TEXT, TEXT, TEXT, TEXT, UUID[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_set_user_workshops(
  target_user_id UUID,
  workshop_ids UUID[]
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $body$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  UPDATE public.profiles
  SET responsible_workshop_ids = COALESCE(workshop_ids, '{}'::uuid[])
  WHERE id = target_user_id;
END;
$body$;

GRANT EXECUTE ON FUNCTION public.admin_set_user_workshops(UUID, UUID[]) TO authenticated;

-- 4. Add soft-delete columns to core tables
ALTER TABLE public.workshops ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL;
ALTER TABLE public.workshops ADD COLUMN IF NOT EXISTS deleted_by TEXT NULL;
CREATE INDEX IF NOT EXISTS idx_workshops_deleted_at ON public.workshops(deleted_at);

ALTER TABLE public.sections ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL;
ALTER TABLE public.sections ADD COLUMN IF NOT EXISTS deleted_by TEXT NULL;
CREATE INDEX IF NOT EXISTS idx_sections_deleted_at ON public.sections(deleted_at);

ALTER TABLE public.lines ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL;
ALTER TABLE public.lines ADD COLUMN IF NOT EXISTS deleted_by TEXT NULL;
CREATE INDEX IF NOT EXISTS idx_lines_deleted_at ON public.lines(deleted_at);

ALTER TABLE public.parts ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL;
ALTER TABLE public.parts ADD COLUMN IF NOT EXISTS deleted_by TEXT NULL;
CREATE INDEX IF NOT EXISTS idx_parts_deleted_at ON public.parts(deleted_at);

ALTER TABLE public.faults ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL;
ALTER TABLE public.faults ADD COLUMN IF NOT EXISTS deleted_by TEXT NULL;
CREATE INDEX IF NOT EXISTS idx_faults_deleted_at ON public.faults(deleted_at);

-- 5. Update RLS policies to enforce workshop isolation for 'responsible'
-- Workshops: responsible cannot create, edit, or delete workshops themselves
DROP POLICY IF EXISTS "ws_insert" ON public.workshops;
CREATE POLICY "ws_insert" ON public.workshops FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin()
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'user' AND is_active = true)
  );

DROP POLICY IF EXISTS "ws_update" ON public.workshops;
CREATE POLICY "ws_update" ON public.workshops FOR UPDATE TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'user' AND is_active = true)
  )
  WITH CHECK (
    public.is_admin()
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'user' AND is_active = true)
  );

DROP POLICY IF EXISTS "ws_delete" ON public.workshops;
CREATE POLICY "ws_delete" ON public.workshops FOR DELETE TO authenticated
  USING (public.is_admin());

-- Sections
DROP POLICY IF EXISTS "sections_insert" ON public.sections;
CREATE POLICY "sections_insert" ON public.sections FOR INSERT TO authenticated
  WITH CHECK (public.can_modify_workshop_items(workshop_id));

DROP POLICY IF EXISTS "sections_update" ON public.sections;
CREATE POLICY "sections_update" ON public.sections FOR UPDATE TO authenticated
  USING (public.can_modify_workshop_items(workshop_id))
  WITH CHECK (public.can_modify_workshop_items(workshop_id));

DROP POLICY IF EXISTS "sections_delete" ON public.sections;
CREATE POLICY "sections_delete" ON public.sections FOR DELETE TO authenticated
  USING (public.is_admin());

-- Lines
DROP POLICY IF EXISTS "ln_insert" ON public.lines;
CREATE POLICY "ln_insert" ON public.lines FOR INSERT TO authenticated
  WITH CHECK (public.can_modify_workshop_items(workshop_id));

DROP POLICY IF EXISTS "ln_update" ON public.lines;
CREATE POLICY "ln_update" ON public.lines FOR UPDATE TO authenticated
  USING (public.can_modify_workshop_items(workshop_id))
  WITH CHECK (public.can_modify_workshop_items(workshop_id));

DROP POLICY IF EXISTS "ln_delete" ON public.lines;
CREATE POLICY "ln_delete" ON public.lines FOR DELETE TO authenticated
  USING (public.is_admin());

-- Parts
DROP POLICY IF EXISTS "pt_insert" ON public.parts;
CREATE POLICY "pt_insert" ON public.parts FOR INSERT TO authenticated
  WITH CHECK (public.can_modify_workshop_items(workshop_id));

DROP POLICY IF EXISTS "pt_update" ON public.parts;
CREATE POLICY "pt_update" ON public.parts FOR UPDATE TO authenticated
  USING (public.can_modify_workshop_items(workshop_id))
  WITH CHECK (public.can_modify_workshop_items(workshop_id));

DROP POLICY IF EXISTS "pt_delete" ON public.parts;
CREATE POLICY "pt_delete" ON public.parts FOR DELETE TO authenticated
  USING (public.is_admin());

-- Faults
DROP POLICY IF EXISTS "ft_insert" ON public.faults;
CREATE POLICY "ft_insert" ON public.faults FOR INSERT TO authenticated
  WITH CHECK (public.can_modify_workshop_items(workshop_id));

DROP POLICY IF EXISTS "ft_update" ON public.faults;
CREATE POLICY "ft_update" ON public.faults FOR UPDATE TO authenticated
  USING (public.can_modify_workshop_items(workshop_id))
  WITH CHECK (public.can_modify_workshop_items(workshop_id));

DROP POLICY IF EXISTS "ft_delete" ON public.faults;
CREATE POLICY "ft_delete" ON public.faults FOR DELETE TO authenticated
  USING (public.is_admin());

-- 6. Trash RPCs: soft_delete_item, purge_expired_trash, get_trash_items, restore_from_trash, hard_delete_from_trash
CREATE OR REPLACE FUNCTION public.soft_delete_item(
  entity_type TEXT,
  item_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $body$
DECLARE
  v_workshop_id UUID;
  v_uid TEXT := auth.uid()::text;
  v_cnt INTEGER;
BEGIN
  IF entity_type = 'workshop' THEN
    IF NOT public.is_admin() THEN
      RAISE EXCEPTION 'Access denied: only administrators can delete workshops';
    END IF;
    SELECT COUNT(*) INTO v_cnt FROM public.sections WHERE workshop_id = item_id AND deleted_at IS NULL;
    IF v_cnt > 0 THEN
      RAISE EXCEPTION 'Сначала удалите все участки из этого цеха';
    END IF;
    SELECT COUNT(*) INTO v_cnt FROM public.lines WHERE workshop_id = item_id AND deleted_at IS NULL;
    IF v_cnt > 0 THEN
      RAISE EXCEPTION 'Сначала удалите все линии из этого цеха';
    END IF;
    UPDATE public.workshops SET deleted_at = now(), deleted_by = v_uid WHERE id = item_id AND deleted_at IS NULL;

  ELSIF entity_type = 'section' THEN
    SELECT workshop_id INTO v_workshop_id FROM public.sections WHERE id = item_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Участок не найден'; END IF;
    IF NOT public.can_soft_delete_in_workshop(v_workshop_id) THEN
      RAISE EXCEPTION 'Нет прав на удаление в этом цехе';
    END IF;
    SELECT COUNT(*) INTO v_cnt FROM public.lines WHERE section_id = item_id AND deleted_at IS NULL;
    IF v_cnt > 0 THEN
      RAISE EXCEPTION 'Сначала удалите все линии из этого участка';
    END IF;
    UPDATE public.sections SET deleted_at = now(), deleted_by = v_uid WHERE id = item_id AND deleted_at IS NULL;

  ELSIF entity_type = 'line' THEN
    SELECT workshop_id INTO v_workshop_id FROM public.lines WHERE id = item_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Линия не найдена'; END IF;
    IF NOT public.can_soft_delete_in_workshop(v_workshop_id) THEN
      RAISE EXCEPTION 'Нет прав на удаление в этом цехе';
    END IF;
    SELECT COUNT(*) INTO v_cnt FROM public.parts WHERE line_id = item_id AND deleted_at IS NULL;
    IF v_cnt > 0 THEN
      RAISE EXCEPTION 'Сначала удалите все запчасти из этой линии';
    END IF;
    UPDATE public.lines SET deleted_at = now(), deleted_by = v_uid WHERE id = item_id AND deleted_at IS NULL;

  ELSIF entity_type = 'part' THEN
    SELECT workshop_id INTO v_workshop_id FROM public.parts WHERE id = item_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Запчасть не найдена'; END IF;
    IF NOT public.can_soft_delete_in_workshop(v_workshop_id) THEN
      RAISE EXCEPTION 'Нет прав на удаление в этом цехе';
    END IF;
    UPDATE public.parts SET deleted_at = now(), deleted_by = v_uid WHERE id = item_id AND deleted_at IS NULL;

  ELSIF entity_type = 'fault' THEN
    SELECT COALESCE(f.workshop_id, l.workshop_id) INTO v_workshop_id
    FROM public.faults f
    LEFT JOIN public.lines l ON l.id = f.line_id
    WHERE f.id = item_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Запись неисправности не найдена'; END IF;
    IF NOT public.can_soft_delete_in_workshop(v_workshop_id) THEN
      RAISE EXCEPTION 'Нет прав на удаление в этом цехе';
    END IF;
    UPDATE public.faults SET deleted_at = now(), deleted_by = v_uid WHERE id = item_id AND deleted_at IS NULL;

  ELSE
    RAISE EXCEPTION 'Unknown entity_type: %', entity_type;
  END IF;
END;
$body$;

GRANT EXECUTE ON FUNCTION public.soft_delete_item(TEXT, UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.purge_expired_trash()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $body$
DECLARE
  v_cutoff TIMESTAMPTZ := now() - INTERVAL '30 days';
  v_urls TEXT[] := '{}';
  v_tmp TEXT[];
  v_deleted_count INTEGER := 0;
  v_rows INTEGER;
BEGIN
  -- Collect storage URLs before deleting rows
  SELECT COALESCE(array_agg(u), '{}') INTO v_tmp
  FROM (
    SELECT photo_url AS u FROM public.faults WHERE deleted_at IS NOT NULL AND deleted_at < v_cutoff AND photo_url IS NOT NULL
    UNION ALL
    SELECT jsonb_array_elements_text(photo_urls) AS u FROM public.faults WHERE deleted_at IS NOT NULL AND deleted_at < v_cutoff AND photo_urls IS NOT NULL AND jsonb_typeof(photo_urls) = 'array'
    UNION ALL
    SELECT photo_url AS u FROM public.parts WHERE deleted_at IS NOT NULL AND deleted_at < v_cutoff AND photo_url IS NOT NULL
    UNION ALL
    SELECT file_url AS u FROM public.parts WHERE deleted_at IS NOT NULL AND deleted_at < v_cutoff AND file_url IS NOT NULL
    UNION ALL
    SELECT jsonb_array_elements_text(photo_urls) AS u FROM public.parts WHERE deleted_at IS NOT NULL AND deleted_at < v_cutoff AND photo_urls IS NOT NULL AND jsonb_typeof(photo_urls) = 'array'
    UNION ALL
    SELECT jsonb_array_elements_text(file_urls) AS u FROM public.parts WHERE deleted_at IS NOT NULL AND deleted_at < v_cutoff AND file_urls IS NOT NULL AND jsonb_typeof(file_urls) = 'array'
    UNION ALL
    SELECT photo_url AS u FROM public.lines WHERE deleted_at IS NOT NULL AND deleted_at < v_cutoff AND photo_url IS NOT NULL
    UNION ALL
    SELECT manufacturer_photo_url AS u FROM public.lines WHERE deleted_at IS NOT NULL AND deleted_at < v_cutoff AND manufacturer_photo_url IS NOT NULL
    UNION ALL
    SELECT file_url AS u FROM public.lines WHERE deleted_at IS NOT NULL AND deleted_at < v_cutoff AND file_url IS NOT NULL
    UNION ALL
    SELECT panel_photo_url AS u FROM public.lines WHERE deleted_at IS NOT NULL AND deleted_at < v_cutoff AND panel_photo_url IS NOT NULL
    UNION ALL
    SELECT jsonb_array_elements_text(photo_urls) AS u FROM public.lines WHERE deleted_at IS NOT NULL AND deleted_at < v_cutoff AND photo_urls IS NOT NULL AND jsonb_typeof(photo_urls) = 'array'
    UNION ALL
    SELECT jsonb_array_elements_text(file_urls) AS u FROM public.lines WHERE deleted_at IS NOT NULL AND deleted_at < v_cutoff AND file_urls IS NOT NULL AND jsonb_typeof(file_urls) = 'array'
    UNION ALL
    SELECT jsonb_array_elements_text(panel_photo_urls) AS u FROM public.lines WHERE deleted_at IS NOT NULL AND deleted_at < v_cutoff AND panel_photo_urls IS NOT NULL AND jsonb_typeof(panel_photo_urls) = 'array'
  ) t
  WHERE u IS NOT NULL AND u <> '';

  v_urls := COALESCE(v_tmp, '{}');

  DELETE FROM public.faults WHERE deleted_at IS NOT NULL AND deleted_at < v_cutoff;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  v_deleted_count := v_deleted_count + v_rows;

  DELETE FROM public.parts WHERE deleted_at IS NOT NULL AND deleted_at < v_cutoff;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  v_deleted_count := v_deleted_count + v_rows;

  -- Only hard-delete lines that have no remaining parts
  DELETE FROM public.lines l
  WHERE l.deleted_at IS NOT NULL
    AND l.deleted_at < v_cutoff
    AND NOT EXISTS (SELECT 1 FROM public.parts p WHERE p.line_id = l.id);
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  v_deleted_count := v_deleted_count + v_rows;

  -- Only hard-delete sections that have no remaining lines
  DELETE FROM public.sections s
  WHERE s.deleted_at IS NOT NULL
    AND s.deleted_at < v_cutoff
    AND NOT EXISTS (SELECT 1 FROM public.lines l WHERE l.section_id = s.id);
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  v_deleted_count := v_deleted_count + v_rows;

  -- Only hard-delete workshops that have no remaining sections or lines
  DELETE FROM public.workshops w
  WHERE w.deleted_at IS NOT NULL
    AND w.deleted_at < v_cutoff
    AND NOT EXISTS (SELECT 1 FROM public.sections s WHERE s.workshop_id = w.id)
    AND NOT EXISTS (SELECT 1 FROM public.lines l WHERE l.workshop_id = w.id)
    AND NOT EXISTS (SELECT 1 FROM public.parts p WHERE p.workshop_id = w.id);
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  v_deleted_count := v_deleted_count + v_rows;

  RETURN jsonb_build_object('deleted_count', v_deleted_count, 'storage_urls', to_jsonb(v_urls));
END;
$body$;

GRANT EXECUTE ON FUNCTION public.purge_expired_trash() TO authenticated;

CREATE OR REPLACE FUNCTION public.get_trash_items()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $body$
DECLARE
  v_items JSONB;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Access denied: administrators only';
  END IF;

  SELECT COALESCE(jsonb_agg(item ORDER BY deleted_at DESC), '[]'::jsonb)
  INTO v_items
  FROM (
    SELECT
      w.id,
      'workshop'::text AS entity_type,
      w.name AS title,
      NULL::text AS subtitle,
      'Цех'::text AS location_path,
      w.deleted_at,
      (w.deleted_at + INTERVAL '30 days') AS expires_at,
      public.get_user_audit_info(w.deleted_by)->>'display_name' AS deleted_by_name
    FROM public.workshops w
    WHERE w.deleted_at IS NOT NULL

    UNION ALL

    SELECT
      s.id,
      'section'::text AS entity_type,
      s.name AS title,
      NULL::text AS subtitle,
      COALESCE(w.name, 'Удалённый цех') AS location_path,
      s.deleted_at,
      (s.deleted_at + INTERVAL '30 days') AS expires_at,
      public.get_user_audit_info(s.deleted_by)->>'display_name' AS deleted_by_name
    FROM public.sections s
    LEFT JOIN public.workshops w ON w.id = s.workshop_id
    WHERE s.deleted_at IS NOT NULL

    UNION ALL

    SELECT
      l.id,
      'line'::text AS entity_type,
      l.name AS title,
      l.description AS subtitle,
      CONCAT_WS(' → ', COALESCE(w.name, 'Цех'), s.name) AS location_path,
      l.deleted_at,
      (l.deleted_at + INTERVAL '30 days') AS expires_at,
      public.get_user_audit_info(l.deleted_by)->>'display_name' AS deleted_by_name
    FROM public.lines l
    LEFT JOIN public.workshops w ON w.id = l.workshop_id
    LEFT JOIN public.sections s ON s.id = l.section_id
    WHERE l.deleted_at IS NOT NULL

    UNION ALL

    SELECT
      p.id,
      'part'::text AS entity_type,
      p.name AS title,
      p.model AS subtitle,
      CONCAT_WS(' → ', COALESCE(w.name, 'Цех'), s.name, COALESCE(l.name, 'Линия')) AS location_path,
      p.deleted_at,
      (p.deleted_at + INTERVAL '30 days') AS expires_at,
      public.get_user_audit_info(p.deleted_by)->>'display_name' AS deleted_by_name
    FROM public.parts p
    LEFT JOIN public.workshops w ON w.id = p.workshop_id
    LEFT JOIN public.lines l ON l.id = p.line_id
    LEFT JOIN public.sections s ON s.id = l.section_id
    WHERE p.deleted_at IS NOT NULL

    UNION ALL

    SELECT
      f.id,
      'fault'::text AS entity_type,
      LEFT(f.symptoms, 120) AS title,
      f.resolution AS subtitle,
      CONCAT_WS(' → ', COALESCE(w.name, 'Цех'), s.name, COALESCE(l.name, 'Линия')) AS location_path,
      f.deleted_at,
      (f.deleted_at + INTERVAL '30 days') AS expires_at,
      public.get_user_audit_info(f.deleted_by)->>'display_name' AS deleted_by_name
    FROM public.faults f
    LEFT JOIN public.lines l ON l.id = f.line_id
    LEFT JOIN public.workshops w ON w.id = COALESCE(f.workshop_id, l.workshop_id)
    LEFT JOIN public.sections s ON s.id = l.section_id
    WHERE f.deleted_at IS NOT NULL
  ) item;

  RETURN v_items;
END;
$body$;

GRANT EXECUTE ON FUNCTION public.get_trash_items() TO authenticated;

CREATE OR REPLACE FUNCTION public.restore_from_trash(
  entity_type TEXT,
  item_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $body$
DECLARE
  v_parent_deleted TIMESTAMPTZ;
  v_sec_deleted TIMESTAMPTZ;
  v_ws_id UUID;
  v_sec_id UUID;
  v_line_id UUID;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Access denied: administrators only';
  END IF;

  IF entity_type = 'workshop' THEN
    UPDATE public.workshops SET deleted_at = NULL, deleted_by = NULL WHERE id = item_id;

  ELSIF entity_type = 'section' THEN
    SELECT workshop_id INTO v_ws_id FROM public.sections WHERE id = item_id;
    SELECT deleted_at INTO v_parent_deleted FROM public.workshops WHERE id = v_ws_id;
    IF NOT FOUND OR v_parent_deleted IS NOT NULL THEN
      RAISE EXCEPTION 'Сначала восстановите родительский цех';
    END IF;
    UPDATE public.sections SET deleted_at = NULL, deleted_by = NULL WHERE id = item_id;

  ELSIF entity_type = 'line' THEN
    SELECT workshop_id, section_id INTO v_ws_id, v_sec_id FROM public.lines WHERE id = item_id;
    SELECT deleted_at INTO v_parent_deleted FROM public.workshops WHERE id = v_ws_id;
    IF NOT FOUND OR v_parent_deleted IS NOT NULL THEN
      RAISE EXCEPTION 'Сначала восстановите родительский цех';
    END IF;
    IF v_sec_id IS NOT NULL THEN
      SELECT deleted_at INTO v_sec_deleted FROM public.sections WHERE id = v_sec_id;
      IF NOT FOUND OR v_sec_deleted IS NOT NULL THEN
        RAISE EXCEPTION 'Сначала восстановите родительский участок';
      END IF;
    END IF;
    UPDATE public.lines SET deleted_at = NULL, deleted_by = NULL WHERE id = item_id;

  ELSIF entity_type = 'part' THEN
    SELECT workshop_id, line_id INTO v_ws_id, v_line_id FROM public.parts WHERE id = item_id;
    SELECT deleted_at INTO v_parent_deleted FROM public.lines WHERE id = v_line_id;
    IF NOT FOUND OR v_parent_deleted IS NOT NULL THEN
      RAISE EXCEPTION 'Сначала восстановите родительскую линию';
    END IF;
    UPDATE public.parts SET deleted_at = NULL, deleted_by = NULL WHERE id = item_id;

  ELSIF entity_type = 'fault' THEN
    SELECT line_id INTO v_line_id FROM public.faults WHERE id = item_id;
    SELECT deleted_at INTO v_parent_deleted FROM public.lines WHERE id = v_line_id;
    IF NOT FOUND OR v_parent_deleted IS NOT NULL THEN
      RAISE EXCEPTION 'Сначала восстановите родительскую линию';
    END IF;
    UPDATE public.faults SET deleted_at = NULL, deleted_by = NULL WHERE id = item_id;

  ELSE
    RAISE EXCEPTION 'Unknown entity_type: %', entity_type;
  END IF;
END;
$body$;

GRANT EXECUTE ON FUNCTION public.restore_from_trash(TEXT, UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.hard_delete_from_trash(
  entity_type TEXT,
  item_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $body$
DECLARE
  v_urls TEXT[] := '{}';
  v_cnt INTEGER;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Access denied: administrators only';
  END IF;

  IF entity_type = 'workshop' THEN
    SELECT COUNT(*) INTO v_cnt FROM public.sections WHERE workshop_id = item_id;
    IF v_cnt > 0 THEN RAISE EXCEPTION 'В цехе ещё есть участки (в том числе в корзине). Сначала удалите их окончательно.'; END IF;
    SELECT COUNT(*) INTO v_cnt FROM public.lines WHERE workshop_id = item_id;
    IF v_cnt > 0 THEN RAISE EXCEPTION 'В цехе ещё есть линии (в том числе в корзине). Сначала удалите их окончательно.'; END IF;
    DELETE FROM public.workshops WHERE id = item_id AND deleted_at IS NOT NULL;

  ELSIF entity_type = 'section' THEN
    SELECT COUNT(*) INTO v_cnt FROM public.lines WHERE section_id = item_id;
    IF v_cnt > 0 THEN RAISE EXCEPTION 'В участке ещё есть линии (в том числе в корзине). Сначала удалите их окончательно.'; END IF;
    DELETE FROM public.sections WHERE id = item_id AND deleted_at IS NOT NULL;

  ELSIF entity_type = 'line' THEN
    SELECT COUNT(*) INTO v_cnt FROM public.parts WHERE line_id = item_id;
    IF v_cnt > 0 THEN RAISE EXCEPTION 'В линии ещё есть запчасти (в том числе в корзине). Сначала удалите их окончательно.'; END IF;
    SELECT COALESCE(array_agg(u), '{}') INTO v_urls
    FROM (
      SELECT photo_url AS u FROM public.lines WHERE id = item_id
      UNION ALL SELECT manufacturer_photo_url AS u FROM public.lines WHERE id = item_id
      UNION ALL SELECT file_url AS u FROM public.lines WHERE id = item_id
      UNION ALL SELECT panel_photo_url AS u FROM public.lines WHERE id = item_id
      UNION ALL SELECT jsonb_array_elements_text(photo_urls) FROM public.lines WHERE id = item_id AND photo_urls IS NOT NULL AND jsonb_typeof(photo_urls) = 'array'
      UNION ALL SELECT jsonb_array_elements_text(file_urls) FROM public.lines WHERE id = item_id AND file_urls IS NOT NULL AND jsonb_typeof(file_urls) = 'array'
      UNION ALL SELECT jsonb_array_elements_text(panel_photo_urls) FROM public.lines WHERE id = item_id AND panel_photo_urls IS NOT NULL AND jsonb_typeof(panel_photo_urls) = 'array'
    ) t WHERE u IS NOT NULL AND u <> '';
    DELETE FROM public.faults WHERE line_id = item_id AND deleted_at IS NOT NULL;
    DELETE FROM public.lines WHERE id = item_id AND deleted_at IS NOT NULL;

  ELSIF entity_type = 'part' THEN
    SELECT COALESCE(array_agg(u), '{}') INTO v_urls
    FROM (
      SELECT photo_url AS u FROM public.parts WHERE id = item_id
      UNION ALL SELECT file_url AS u FROM public.parts WHERE id = item_id
      UNION ALL SELECT jsonb_array_elements_text(photo_urls) FROM public.parts WHERE id = item_id AND photo_urls IS NOT NULL AND jsonb_typeof(photo_urls) = 'array'
      UNION ALL SELECT jsonb_array_elements_text(file_urls) FROM public.parts WHERE id = item_id AND file_urls IS NOT NULL AND jsonb_typeof(file_urls) = 'array'
    ) t WHERE u IS NOT NULL AND u <> '';
    DELETE FROM public.parts WHERE id = item_id AND deleted_at IS NOT NULL;

  ELSIF entity_type = 'fault' THEN
    SELECT COALESCE(array_agg(u), '{}') INTO v_urls
    FROM (
      SELECT photo_url AS u FROM public.faults WHERE id = item_id
      UNION ALL SELECT jsonb_array_elements_text(photo_urls) FROM public.faults WHERE id = item_id AND photo_urls IS NOT NULL AND jsonb_typeof(photo_urls) = 'array'
    ) t WHERE u IS NOT NULL AND u <> '';
    DELETE FROM public.faults WHERE id = item_id AND deleted_at IS NOT NULL;

  ELSE
    RAISE EXCEPTION 'Unknown entity_type: %', entity_type;
  END IF;

  RETURN jsonb_build_object('storage_urls', to_jsonb(COALESCE(v_urls, '{}')));
END;
$body$;

GRANT EXECUTE ON FUNCTION public.hard_delete_from_trash(TEXT, UUID) TO authenticated;

-- Optional pg_cron daily cleanup if extension is installed
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('zapchasti_purge_trash');
    PERFORM cron.schedule('zapchasti_purge_trash', '0 4 * * *', 'SELECT public.purge_expired_trash();');
  END IF;
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

NOTIFY pgrst, 'reload schema';
