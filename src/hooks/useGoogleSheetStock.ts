import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import {
  DEFAULT_GOOGLE_SHEET_CONFIG,
  buildGoogleSheetCsvUrl,
  parseStockMapFromCsv,
  type ParsedSheetStock,
} from '@/lib/googleSheets'
import type { GoogleSheetStockConfig } from '@/types'

const GOOGLE_SHEET_KEY = 'google_sheet_stock'

export const googleSheetKeys = {
  config: ['googleSheetStock', 'config'] as const,
  data: (url: string, c1: string, c2: string, q: string) =>
    ['googleSheetStock', 'data', url, c1, c2, q] as const,
}

export function useGoogleSheetStockConfig() {
  return useQuery({
    queryKey: googleSheetKeys.config,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('app_settings')
        .select('value')
        .eq('key', GOOGLE_SHEET_KEY)
        .single()

      if (error || !data?.value) {
        return DEFAULT_GOOGLE_SHEET_CONFIG
      }

      const raw = data.value as Partial<GoogleSheetStockConfig>
      return {
        sheet_url: typeof raw.sheet_url === 'string' ? raw.sheet_url : '',
        col_code_1c:
          typeof raw.col_code_1c === 'string' && raw.col_code_1c.trim()
            ? raw.col_code_1c
            : DEFAULT_GOOGLE_SHEET_CONFIG.col_code_1c,
        col_nomenclature:
          typeof raw.col_nomenclature === 'string' && raw.col_nomenclature.trim()
            ? raw.col_nomenclature
            : DEFAULT_GOOGLE_SHEET_CONFIG.col_nomenclature,
        col_quantity:
          typeof raw.col_quantity === 'string' && raw.col_quantity.trim()
            ? raw.col_quantity
            : DEFAULT_GOOGLE_SHEET_CONFIG.col_quantity,
      } satisfies GoogleSheetStockConfig
    },
  })
}

export function useSaveGoogleSheetStockConfig() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (config: GoogleSheetStockConfig) => {
      const { data: { user } } = await supabase.auth.getUser()
      const { error } = await supabase
        .from('app_settings')
        .upsert(
          {
            key: GOOGLE_SHEET_KEY,
            value: config,
            updated_by: user?.id ?? null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'key' }
        )
      if (error) throw new Error(error.message)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['googleSheetStock'] })
    },
  })
}

export async function fetchGoogleSheetStock(
  config: GoogleSheetStockConfig
): Promise<ParsedSheetStock> {
  const csvUrl = buildGoogleSheetCsvUrl(config.sheet_url)
  if (!csvUrl) {
    throw new Error('Некорректная ссылка или ID Google Таблицы')
  }

  const res = await fetch(csvUrl, { cache: 'no-store' })
  if (!res.ok) {
    throw new Error(`Не удалось загрузить таблицу (HTTP ${res.status}). Проверьте доступ по ссылке.`)
  }
  const csvText = await res.text()
  if (csvText.trim().startsWith('<')) {
    throw new Error('Google Таблица вернула HTML вместо CSV. Убедитесь, что открыт доступ на чтение «Все, у кого есть ссылка».')
  }

  return parseStockMapFromCsv(csvText, config)
}

export function useGoogleSheetStock(enabled = true) {
  const { data: config } = useGoogleSheetStockConfig()
  const sheetUrl = config?.sheet_url?.trim() ?? ''
  const col1 = config?.col_code_1c ?? DEFAULT_GOOGLE_SHEET_CONFIG.col_code_1c
  const col2 = config?.col_nomenclature ?? DEFAULT_GOOGLE_SHEET_CONFIG.col_nomenclature
  const colQty = config?.col_quantity ?? DEFAULT_GOOGLE_SHEET_CONFIG.col_quantity

  const query = useQuery({
    queryKey: googleSheetKeys.data(sheetUrl, col1, col2, colQty),
    enabled: enabled && Boolean(sheetUrl),
    staleTime: 5 * 60 * 1000,
    retry: 1,
    queryFn: async () => fetchGoogleSheetStock(config!),
  })

  return {
    config,
    isConfigured: Boolean(sheetUrl),
    ...query,
  }
}
