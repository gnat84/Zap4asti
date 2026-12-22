-- ====================================================================
-- Migration 032: Line Documentation Photos & Original File Names Map
-- ====================================================================

ALTER TABLE public.lines
  ADD COLUMN IF NOT EXISTS doc_photo_urls JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.lines
  ADD COLUMN IF NOT EXISTS file_names JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.parts
  ADD COLUMN IF NOT EXISTS file_names JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Include doc_photo_urls in Trash storage cleanup functions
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
    UNION ALL
    SELECT jsonb_array_elements_text(doc_photo_urls) AS u FROM public.lines WHERE deleted_at IS NOT NULL AND deleted_at < v_cutoff AND doc_photo_urls IS NOT NULL AND jsonb_typeof(doc_photo_urls) = 'array'
  ) t
  WHERE u IS NOT NULL AND u <> '';

  v_urls := COALESCE(v_tmp, '{}');

  DELETE FROM public.faults WHERE deleted_at IS NOT NULL AND deleted_at < v_cutoff;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  v_deleted_count := v_deleted_count + v_rows;

  DELETE FROM public.parts WHERE deleted_at IS NOT NULL AND deleted_at < v_cutoff;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  v_deleted_count := v_deleted_count + v_rows;

  DELETE FROM public.lines l
  WHERE l.deleted_at IS NOT NULL
    AND l.deleted_at < v_cutoff
    AND NOT EXISTS (SELECT 1 FROM public.parts p WHERE p.line_id = l.id);
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  v_deleted_count := v_deleted_count + v_rows;

  DELETE FROM public.sections s
  WHERE s.deleted_at IS NOT NULL
    AND s.deleted_at < v_cutoff
    AND NOT EXISTS (SELECT 1 FROM public.lines l WHERE l.section_id = s.id);
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  v_deleted_count := v_deleted_count + v_rows;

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
      UNION ALL SELECT jsonb_array_elements_text(doc_photo_urls) FROM public.lines WHERE id = item_id AND doc_photo_urls IS NOT NULL AND jsonb_typeof(doc_photo_urls) = 'array'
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

NOTIFY pgrst, 'reload schema';
