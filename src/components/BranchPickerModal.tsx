import { useState, useMemo, useEffect, useRef } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useWorkshops } from '@/hooks/useWorkshops'
import { useAllSections } from '@/hooks/useSections'
import { useAllLines, useMoveLine, useCopyLine } from '@/hooks/useLines'
import { useCopyPart } from '@/hooks/useParts'
import { useBackButtonHandler } from '@/hooks/useBackButton'
import { X, Copy, FolderInput } from 'lucide-react'
import type { Line, Part } from '@/types'

type BranchPickerProps =
  | {
      mode: 'move-line'
      line: Line
      onClose: () => void
      onSuccess?: (targetWorkshopId: string, targetSectionId: string | null) => void
    }
  | {
      mode: 'copy-line'
      line: Line
      onClose: () => void
      onSuccess?: (newLine: Line) => void
    }
  | {
      mode: 'copy-part'
      part: Part
      onClose: () => void
      onSuccess?: (newPart: Part) => void
    }

export function BranchPickerModal(props: BranchPickerProps) {
  const { mode, onClose } = props
  useBackButtonHandler(true, onClose)

  const { isResponsible, responsibleWorkshopIds } = useAuth()
  const { data: allWorkshops = [] } = useWorkshops()
  const workshops = useMemo(
    () =>
      isResponsible
        ? allWorkshops.filter((w) => responsibleWorkshopIds.includes(w.id))
        : allWorkshops,
    [allWorkshops, isResponsible, responsibleWorkshopIds]
  )
  const { data: allSections = [] } = useAllSections()
  const { data: allLines = [] } = useAllLines()

  const moveLine = useMoveLine()
  const copyLine = useCopyLine()
  const copyPart = useCopyPart()

  const initialWorkshopId = mode === 'copy-part' ? props.part.workshop_id : props.line.workshop_id
  const initialLineObj = useMemo(
    () => (mode === 'copy-part' ? allLines.find((l) => l.id === props.part.line_id) : props.line),
    [mode, allLines, props]
  )
  const initialSectionId =
    mode === 'copy-part' ? (initialLineObj?.section_id ?? '') : (props.line.section_id ?? '')

  const [workshopId, setWorkshopId] = useState(initialWorkshopId)
  const [sectionId, setSectionId] = useState(initialSectionId)
  const [lineId, setLineId] = useState(mode === 'copy-part' ? props.part.line_id : '')
  const [copyPartsFlag, setCopyPartsFlag] = useState(true)
  const [error, setError] = useState('')
  const syncedInitialSectionRef = useRef(false)

  // Ensure responsible users copy/move into one of their assigned workshops
  useEffect(() => {
    if (workshops.length === 0) return
    if (!workshops.some((w) => w.id === workshopId)) {
      const nextWorkshopId = workshops[0].id
      setWorkshopId(nextWorkshopId)
      setSectionId('')
      if (mode === 'copy-part') {
        const firstLine = allLines.find((l) => l.workshop_id === nextWorkshopId)
        setLineId(firstLine?.id ?? '')
      }
    }
  }, [workshops, workshopId, mode, allLines])

  // Keep initial sectionId synced once allLines loads for copy-part
  useEffect(() => {
    if (mode === 'copy-part' && !syncedInitialSectionRef.current && initialLineObj) {
      syncedInitialSectionRef.current = true
      if (initialLineObj.section_id) {
        setSectionId(initialLineObj.section_id)
      }
    }
  }, [mode, initialLineObj])

  const workshopSections = useMemo(
    () => allSections.filter((s) => s.workshop_id === workshopId),
    [allSections, workshopId]
  )

  const availableLines = useMemo(() => {
    if (mode !== 'copy-part') return []
    return allLines.filter((l) => {
      if (l.workshop_id !== workshopId) return false
      if (sectionId === '__none__') return !l.section_id
      if (sectionId) return l.section_id === sectionId
      return true
    })
  }, [mode, allLines, workshopId, sectionId])

  const handleWorkshopChange = (nextWorkshopId: string) => {
    setWorkshopId(nextWorkshopId)
    setSectionId('')
    if (mode === 'copy-part') {
      const firstLine = allLines.find((l) => l.workshop_id === nextWorkshopId)
      setLineId(firstLine?.id ?? '')
    }
  }

  const handleSectionChange = (nextSectionId: string) => {
    setSectionId(nextSectionId)
    if (mode === 'copy-part') {
      const firstLine = allLines.find((l) => {
        if (l.workshop_id !== workshopId) return false
        if (nextSectionId === '__none__') return !l.section_id
        if (nextSectionId) return l.section_id === nextSectionId
        return true
      })
      setLineId(firstLine?.id ?? '')
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (mode === 'move-line') {
      const targetSectionId = sectionId || null
      if (
        workshopId === props.line.workshop_id &&
        targetSectionId === (props.line.section_id ?? null)
      ) {
        setError('Выберите другой цех или участок для перемещения')
        return
      }
      moveLine.mutate(
        {
          lineId: props.line.id,
          targetWorkshopId: workshopId,
          targetSectionId,
        },
        {
          onSuccess: () => {
            props.onSuccess?.(workshopId, targetSectionId)
            onClose()
          },
          onError: (err) => setError(err.message),
        }
      )
      return
    }

    if (mode === 'copy-line') {
      const targetSectionId = sectionId || null
      copyLine.mutate(
        {
          sourceLine: props.line,
          targetWorkshopId: workshopId,
          targetSectionId,
          copyParts: copyPartsFlag,
        },
        {
          onSuccess: (newLine) => {
            props.onSuccess?.(newLine)
            onClose()
          },
          onError: (err) => setError(err.message),
        }
      )
      return
    }

    if (!lineId) {
      setError('Выберите целевую линию')
      return
    }
    copyPart.mutate(
      {
        sourcePart: props.part,
        targetWorkshopId: workshopId,
        targetLineId: lineId,
      },
      {
        onSuccess: (newPart) => {
          props.onSuccess?.(newPart)
          onClose()
        },
        onError: (err) => setError(err.message),
      }
    )
  }

  const isPending = moveLine.isPending || copyLine.isPending || copyPart.isPending

  const title =
    mode === 'move-line'
      ? `Переместить линию «${props.line.name}»`
      : mode === 'copy-line'
        ? `Копировать линию «${props.line.name}»`
        : `Копировать запчасть «${props.part.name}»`

  return (
    <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50">
      <div className="bg-white rounded-t-2xl sm:rounded-lg p-6 w-full sm:max-w-md sm:m-4 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold flex items-center gap-2 pr-2">
            {mode === 'move-line' ? (
              <FolderInput className="w-5 h-5 text-blue-600 shrink-0" />
            ) : (
              <Copy className="w-5 h-5 text-blue-600 shrink-0" />
            )}
            <span className="truncate">{title}</span>
          </h2>
          <button type="button" onClick={onClose} className="p-1 text-gray-500 hover:text-gray-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm">
              {error}
            </div>
          )}

          {mode !== 'move-line' && (
            <div className="p-3 bg-blue-50 border border-blue-100 rounded-lg text-xs text-blue-800">
              Новое название:{' '}
              <strong>
                {mode === 'copy-line' ? `${props.line.name} (копия)` : `${props.part.name} (копия)`}
              </strong>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Цех</label>
            {workshops.length === 0 ? (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
                Нет доступных цехов для выбора (проверьте назначение цехов у администратора).
              </div>
            ) : (
              <select
                value={workshopId}
                onChange={(e) => handleWorkshopChange(e.target.value)}
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 text-base"
                required
              >
                {workshops.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {mode === 'copy-part' ? 'Участок (фильтр)' : 'Участок'}
            </label>
            <select
              value={sectionId}
              onChange={(e) => handleSectionChange(e.target.value)}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 text-base"
            >
              {mode === 'copy-part' ? (
                <>
                  <option value="">Все участки и линии цеха</option>
                  <option value="__none__">Без участка (прямо в цехе)</option>
                </>
              ) : (
                <option value="">Без участка (прямо в цех)</option>
              )}
              {workshopSections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          {mode === 'copy-part' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Целевая линия</label>
              <select
                value={lineId}
                onChange={(e) => setLineId(e.target.value)}
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 text-base"
                required
              >
                {availableLines.length === 0 ? (
                  <option value="">Нет доступных линий в этой ветке</option>
                ) : (
                  availableLines.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          {mode === 'copy-line' && (
            <label className="flex items-center gap-2.5 cursor-pointer text-sm text-gray-700">
              <input
                type="checkbox"
                checked={copyPartsFlag}
                onChange={(e) => setCopyPartsFlag(e.target.checked)}
                className="w-4 h-4 accent-blue-600"
              />
              <span>Копировать также запчасти этой линии</span>
            </label>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg font-medium"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={isPending || (mode === 'copy-part' && !lineId)}
              className="flex-1 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 font-medium"
            >
              {isPending
                ? 'Выполнение...'
                : mode === 'move-line'
                  ? 'Переместить'
                  : 'Копировать'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
