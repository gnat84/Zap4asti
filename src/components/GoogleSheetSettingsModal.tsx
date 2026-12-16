import { useState, useEffect, useRef } from 'react'
import { useAuth } from '@/hooks/useAuth'
import {
  useGoogleSheetStockConfig,
  useSaveGoogleSheetStockConfig,
  fetchGoogleSheetStock,
} from '@/hooks/useGoogleSheetStock'
import { DEFAULT_GOOGLE_SHEET_CONFIG, extractGoogleSheetIds } from '@/lib/googleSheets'
import { useUnsavedClose } from '@/hooks/useUnsavedClose'
import { X, FileSpreadsheet, CheckCircle2, ExternalLink } from 'lucide-react'
import type { GoogleSheetStockConfig } from '@/types'

interface GoogleSheetSettingsModalProps {
  onClose: () => void
}

export function GoogleSheetSettingsModal({ onClose }: GoogleSheetSettingsModalProps) {
  const { isAdmin } = useAuth()
  const { data: loadedConfig } = useGoogleSheetStockConfig()
  const saveMutation = useSaveGoogleSheetStockConfig()

  const [sheetUrl, setSheetUrl] = useState(DEFAULT_GOOGLE_SHEET_CONFIG.sheet_url)
  const [colCode1c, setColCode1c] = useState(DEFAULT_GOOGLE_SHEET_CONFIG.col_code_1c)
  const [colNomenclature, setColNomenclature] = useState(DEFAULT_GOOGLE_SHEET_CONFIG.col_nomenclature)
  const [colQuantity, setColQuantity] = useState(DEFAULT_GOOGLE_SHEET_CONFIG.col_quantity)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<string>('')
  const [error, setError] = useState('')
  const syncedRef = useRef(false)
  const initialSnapshotRef = useRef(JSON.stringify(DEFAULT_GOOGLE_SHEET_CONFIG))

  useEffect(() => {
    if (loadedConfig && !syncedRef.current) {
      syncedRef.current = true
      setSheetUrl(loadedConfig.sheet_url)
      setColCode1c(loadedConfig.col_code_1c)
      setColNomenclature(loadedConfig.col_nomenclature)
      setColQuantity(loadedConfig.col_quantity)
      initialSnapshotRef.current = JSON.stringify({
        sheet_url: loadedConfig.sheet_url,
        col_code_1c: loadedConfig.col_code_1c,
        col_nomenclature: loadedConfig.col_nomenclature,
        col_quantity: loadedConfig.col_quantity,
      })
    }
  }, [loadedConfig])

  const currentConfig: GoogleSheetStockConfig = {
    sheet_url: sheetUrl.trim(),
    col_code_1c: colCode1c.trim() || DEFAULT_GOOGLE_SHEET_CONFIG.col_code_1c,
    col_nomenclature: colNomenclature.trim() || DEFAULT_GOOGLE_SHEET_CONFIG.col_nomenclature,
    col_quantity: colQuantity.trim() || DEFAULT_GOOGLE_SHEET_CONFIG.col_quantity,
  }

  const isDirty = isAdmin && JSON.stringify(currentConfig) !== initialSnapshotRef.current
  const requestClose = useUnsavedClose(isDirty, onClose)

  const handleTest = async () => {
    setError('')
    setTestResult('')
    if (!currentConfig.sheet_url) {
      setError('Укажите ссылку на Google Таблицу')
      return
    }
    setTesting(true)
    try {
      const parsed = await fetchGoogleSheetStock(currentConfig)
      const missingCols: string[] = []
      if (!parsed.matchedColumns.quantityFound) {
        missingCols.push(`«${currentConfig.col_quantity}»`)
      }
      if (!parsed.matchedColumns.code1cFound && !parsed.matchedColumns.nomenclatureFound) {
        missingCols.push(`«${currentConfig.col_code_1c}» или «${currentConfig.col_nomenclature}»`)
      }
      if (missingCols.length > 0) {
        setError(`Таблица прочитана, но не найдены колонки: ${missingCols.join(', ')}`)
      } else {
        const keyCount = Object.keys(parsed.stockMap).length
        setTestResult(
          `Подключено успешно: найдено ${parsed.rowCount} строк, проиндексировано ${keyCount} номеров.`
        )
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка проверки таблицы')
    } finally {
      setTesting(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    saveMutation.mutate(currentConfig, {
      onSuccess: () => onClose(),
      onError: (err) => setError(err instanceof Error ? err.message : 'Ошибка сохранения'),
    })
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50">
      <div className="bg-white rounded-t-2xl sm:rounded-lg p-6 w-full sm:max-w-lg sm:m-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-green-600" />
            Склад (Google Таблица)
          </h2>
          <button type="button" onClick={requestClose} className="p-1 text-gray-500 hover:text-gray-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm">
              {error}
            </div>
          )}
          {testResult && (
            <div className="p-3 bg-green-50 border border-green-200 rounded-md text-green-700 text-sm flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{testResult}</span>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Ссылка на Google Таблицу
            </label>
            <input
              type="text"
              value={sheetUrl}
              onChange={(e) => setSheetUrl(e.target.value)}
              readOnly={!isAdmin}
              placeholder="https://docs.google.com/spreadsheets/d/..."
              className={`w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm ${!isAdmin ? 'bg-gray-50 text-gray-600' : ''}`}
            />
            <p className="text-xs text-gray-500 mt-1">
              В Google Таблице должен быть включён доступ на просмотр: «Все, у кого есть ссылка — Читатель».
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Колонка «Номер 1С»
              </label>
              <input
                type="text"
                value={colCode1c}
                onChange={(e) => setColCode1c(e.target.value)}
                readOnly={!isAdmin}
                className={`w-full px-2.5 py-2 border border-gray-300 rounded-lg text-sm ${!isAdmin ? 'bg-gray-50 text-gray-600' : ''}`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Колонка «Номенкл. номер»
              </label>
              <input
                type="text"
                value={colNomenclature}
                onChange={(e) => setColNomenclature(e.target.value)}
                readOnly={!isAdmin}
                className={`w-full px-2.5 py-2 border border-gray-300 rounded-lg text-sm ${!isAdmin ? 'bg-gray-50 text-gray-600' : ''}`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Колонка «Количество»
              </label>
              <input
                type="text"
                value={colQuantity}
                onChange={(e) => setColQuantity(e.target.value)}
                readOnly={!isAdmin}
                className={`w-full px-2.5 py-2 border border-gray-300 rounded-lg text-sm ${!isAdmin ? 'bg-gray-50 text-gray-600' : ''}`}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={handleTest}
              disabled={testing}
              className="px-3 py-2 border border-green-300 text-green-700 bg-green-50 hover:bg-green-100 rounded-lg text-sm font-medium disabled:opacity-50"
            >
              {testing ? 'Проверка...' : 'Проверить подключение'}
            </button>
            {(() => {
              const { spreadsheetId, gid } = extractGoogleSheetIds(currentConfig.sheet_url)
              const openUrl = /^https?:\/\//i.test(currentConfig.sheet_url)
                ? currentConfig.sheet_url
                : spreadsheetId
                  ? `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit${gid ? `#gid=${gid}` : ''}`
                  : ''
              return openUrl ? (
                <a
                  href={openUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 border border-blue-300 text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg text-sm font-medium"
                >
                  <ExternalLink className="w-4 h-4" />
                  Открыть
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-200 text-gray-400 bg-gray-50 rounded-lg text-sm font-medium cursor-not-allowed"
                >
                  <ExternalLink className="w-4 h-4" />
                  Открыть
                </button>
              )
            })()}
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={requestClose}
              className="flex-1 px-4 py-2.5 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg font-medium"
            >
              {isAdmin ? 'Отмена' : 'Закрыть'}
            </button>
            {isAdmin && (
              <button
                type="submit"
                disabled={saveMutation.isPending}
                className="flex-1 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 font-medium"
              >
                {saveMutation.isPending ? 'Сохранение...' : 'Сохранить'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}
