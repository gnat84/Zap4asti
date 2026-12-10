-- ====================================================================
-- Migration 028: Sections (Участки) between Workshops and Lines
-- Supports both: Цех -> Участок -> Линия AND Цех -> Линия
-- ====================================================================

CREATE TABLE IF NOT EXISTS public.sections (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  workshop_id UUID NOT NULL REFERENCES public.workshops(id) ON DELETE CASCADE,
  created_by TEXT NULL,
  updated_by TEXT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sections_workshop ON public.sections(workshop_id);

ALTER TABLE public.sections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sections_select" ON public.sections;
CREATE POLICY "sections_select" ON public.sections
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "sections_insert" ON public.sections;
CREATE POLICY "sections_insert" ON public.sections
  FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "sections_update" ON public.sections;
CREATE POLICY "sections_update" ON public.sections
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "sections_delete" ON public.sections;
CREATE POLICY "sections_delete" ON public.sections
  FOR DELETE TO authenticated USING ((select public.is_admin()));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.sections TO authenticated;

-- Audit trigger for sections
DROP TRIGGER IF EXISTS trg_sections_audit ON public.sections;
CREATE TRIGGER trg_sections_audit
  BEFORE INSERT OR UPDATE ON public.sections
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_func();

-- Computed audit columns for sections
CREATE OR REPLACE FUNCTION public.created_by_user(s public.sections)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $body$
BEGIN
  IF NOT public.is_admin() THEN
    RETURN NULL;
  END IF;
  RETURN public.get_user_audit_info(s.created_by);
END;
$body$;

CREATE OR REPLACE FUNCTION public.updated_by_user(s public.sections)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $body$
BEGIN
  IF NOT public.is_admin() THEN
    RETURN NULL;
  END IF;
  RETURN public.get_user_audit_info(s.updated_by);
END;
$body$;

GRANT EXECUTE ON FUNCTION public.created_by_user(public.sections) TO authenticated;
GRANT EXECUTE ON FUNCTION public.updated_by_user(public.sections) TO authenticated;

-- Optional section_id on lines
ALTER TABLE public.lines
  ADD COLUMN IF NOT EXISTS section_id UUID NULL REFERENCES public.sections(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_lines_section ON public.lines(section_id);

-- Refresh PostgREST schema cache so API sees section_id immediately
NOTIFY pgrst, 'reload schema';
