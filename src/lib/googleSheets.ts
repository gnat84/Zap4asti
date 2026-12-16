import type { GoogleSheetStockConfig } from '@/types'

export const DEFAULT_GOOGLE_SHEET_CONFIG: GoogleSheetStockConfig = {
  sheet_url: '',
  col_code_1c: 'Номер 1С',
  col_nomenclature: 'Номенклатурный номер',
  col_quantity: 'Количество',
}

export function extractGoogleSheetIds(input: string): {
  spreadsheetId: string | null
  gid: string | null
} {
  const trimmed = input.trim()
  if (!trimmed) return { spreadsheetId: null, gid: null }

  // Direct spreadsheet ID pasted
  if (/^[a-zA-Z0-9_-]{20,}$/.test(trimmed) && !trimmed.includes('/')) {
    return { spreadsheetId: trimmed, gid: null }
  }

  const idMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/)
  const gidMatch = trimmed.match(/[?#&]gid=(\d+)/)

  return {
    spreadsheetId: idMatch ? idMatch[1] : null,
    gid: gidMatch ? gidMatch[1] : null,
  }
}

export function buildGoogleSheetCsvUrl(sheetUrl: string): string | null {
  const { spreadsheetId, gid } = extractGoogleSheetIds(sheetUrl)
  if (!spreadsheetId) return null
  const base = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv`
  return gid ? `${base}&gid=${gid}` : base
}

/**
 * Parses CSV text supporting quoted fields, escaped quotes (""), commas, and CRLF/LF newlines.
 */
export function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false

  const text = csvText.replace(/^\uFEFF/, '')

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        field += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      row.push(field)
      field = ''
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else if (ch === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else {
      field += ch
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field)
    rows.push(row)
  }

  return rows
}

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function normalizeLookupKey(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase()
}

export interface ParsedSheetStock {
  stockMap: Record<string, string>
  rowCount: number
  matchedColumns: {
    code1cFound: boolean
    nomenclatureFound: boolean
    quantityFound: boolean
  }
}

export function parseStockMapFromCsv(
  csvText: string,
  config: GoogleSheetStockConfig
): ParsedSheetStock {
  const rows = parseCsvRows(csvText).filter((r) => r.some((cell) => cell.trim() !== ''))
  if (rows.length === 0) {
    return {
      stockMap: {},
      rowCount: 0,
      matchedColumns: { code1cFound: false, nomenclatureFound: false, quantityFound: false },
    }
  }

  const headers = rows[0].map(normalizeHeader)
  const code1cTarget = normalizeHeader(config.col_code_1c || 'Номер 1С')
  const nomTarget = normalizeHeader(config.col_nomenclature || 'Номенклатурный номер')
  const qtyTarget = normalizeHeader(config.col_quantity || 'Количество')

  const findColumn = (target: string) => {
    if (!target) return -1
    const exact = headers.indexOf(target)
    if (exact >= 0) return exact
    return headers.findIndex((h) => h.includes(target) || target.includes(h))
  }

  const code1cIdx = findColumn(code1cTarget)
  const nomIdx = findColumn(nomTarget)
  const qtyIdx = findColumn(qtyTarget)

  const stockMap: Record<string, string> = {}
  let dataRows = 0

  if (qtyIdx < 0 || (code1cIdx < 0 && nomIdx < 0)) {
    return {
      stockMap,
      rowCount: 0,
      matchedColumns: {
        code1cFound: code1cIdx >= 0,
        nomenclatureFound: nomIdx >= 0,
        quantityFound: qtyIdx >= 0,
      },
    }
  }

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r]
    const rawQty = (row[qtyIdx] ?? '').trim()
    if (rawQty === '') continue
    dataRows++

    if (code1cIdx >= 0) {
      const k1 = normalizeLookupKey(row[code1cIdx])
      if (k1 && stockMap[k1] === undefined) {
        stockMap[k1] = rawQty
      }
    }
    if (nomIdx >= 0) {
      const k2 = normalizeLookupKey(row[nomIdx])
      if (k2 && stockMap[k2] === undefined) {
        stockMap[k2] = rawQty
      }
    }
  }

  return {
    stockMap,
    rowCount: dataRows,
    matchedColumns: {
      code1cFound: code1cIdx >= 0,
      nomenclatureFound: nomIdx >= 0,
      quantityFound: qtyIdx >= 0,
    },
  }
}

export function lookupQuantityByInventoryNumber(
  stockMap: Record<string, string> | undefined,
  inventoryNumber?: string | null
): string | null {
  if (!stockMap || !inventoryNumber) return null
  const key = normalizeLookupKey(inventoryNumber)
  if (!key) return null
  if (stockMap[key] !== undefined) return stockMap[key]
  // Support stripped leading zeros if exact key didn't match
  const stripped = key.replace(/^0+/, '')
  if (stripped && stockMap[stripped] !== undefined) return stockMap[stripped]
  return null
}
