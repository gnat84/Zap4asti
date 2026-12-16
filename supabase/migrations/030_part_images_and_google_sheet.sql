-- ====================================================================
-- Migration 030: Part System Images ("Образ") & Google Sheet Stock Config
-- ====================================================================

ALTER TABLE public.parts
  ADD COLUMN IF NOT EXISTS has_image BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.parts
  ADD COLUMN IF NOT EXISTS images JSONB NULL;

CREATE INDEX IF NOT EXISTS idx_parts_has_image ON public.parts(has_image);

INSERT INTO public.app_settings (key, value)
VALUES (
  'google_sheet_stock',
  '{"sheet_url": "", "col_code_1c": "Номер 1С", "col_nomenclature": "Номенклатурный номер", "col_quantity": "Количество"}'::jsonb
)
ON CONFLICT (key) DO NOTHING;

NOTIFY pgrst, 'reload schema';
