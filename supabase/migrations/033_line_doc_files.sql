-- ====================================================================
-- Migration 033: Line Documentation Files (separate from Electrical Schemes)
-- ====================================================================

ALTER TABLE public.lines
  ADD COLUMN IF NOT EXISTS doc_file_urls JSONB NOT NULL DEFAULT '[]'::jsonb;

NOTIFY pgrst, 'reload schema';
