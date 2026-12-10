import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { useWorkshop } from '@/hooks/useWorkshops'
import { useSection, useDeleteSection } from '@/hooks/useSections'
import { useSectionLines, useDeleteLine } from '@/hooks/useLines'
import { supabase } from '@/lib/supabase'
import { Breadcrumb } from '@/components/Breadcrumb'
import { LineForm } from '@/components/LineForm'
import { SectionForm } from '@/components/SectionForm'
import { AuditBlock } from '@/components/AuditBlock'
import { Plus, ArrowRight, ArrowLeft, Inbox, Trash2, Pencil } from 'lucide-react'
import type { Line } from '@/types'

const EMPTY_LINES: Line[] = []

export function SectionPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { isAdmin } = useAuth()
  const [showLineForm, setShowLineForm] = useState(false)
  const [editingSection, setEditingSection] = useState(false)
  const [partsCount, setPartsCount] = useState<Record<string, number>>({})

  const { data: section } = useSection(id)
  const { data: workshop } = useWorkshop(section?.workshop_id)
  const { data: lines = EMPTY_LINES } = useSectionLines(id)
  const deleteLine = useDeleteLine()
  const deleteSection = useDeleteSection()

  const lineIdsKey = lines.map((l) => l.id).join(',')

  useEffect(() => {
    if (!lineIdsKey) {
      setPartsCount((prev) => (Object.keys(prev).length === 0 ? prev : {}))
      return
    }
    let cancelled = false
    const fetchPartsCount = async () => {
      const lineIds = lineIdsKey.split(',')
      const { data } = await supabase
        .from('parts')
        .select('line_id')
        .in('line_id', lineIds)
      if (!cancelled && data) {
        const counts: Record<string, number> = {}
        data.forEach((p) => {
          counts[p.line_id] = (counts[p.line_id] || 0) + 1
        })
        setPartsCount(counts)
      }
    }
    fetchPartsCount()
    return () => {
      cancelled = true
    }
  }, [lineIdsKey])

  const handleDeleteLine = (e: React.MouseEvent, lineId: string, lineName: string) => {
    e.preventDefault()
    e.stopPropagation()
    if ((partsCount[lineId] || 0) > 0) {
      alert('Сначала удалите все запчасти из этой линии')
      return
    }
    if (!confirm(`Удалить линию «${lineName}»?`)) return
    deleteLine.mutate({ id: lineId, workshopId: section?.workshop_id ?? '' })
  }

  const handleDeleteSection = () => {
    if (!id || !section) return
    if (lines.length > 0) {
      alert('Сначала удалите все линии из этого участка')
      return
    }
    if (!confirm(`Удалить участок «${section.name}»?`)) return
    deleteSection.mutate(
      { id, workshopId: section.workshop_id },
      {
        onSuccess: () => navigate(`/workshop/${section.workshop_id}`),
      }
    )
  }

  return (
    <div>
      <Breadcrumb
        items={[
          {
            label: workshop?.name || '...',
            path: section?.workshop_id ? `/workshop/${section.workshop_id}` : '/',
          },
          { label: section?.name || '...', path: `/section/${id}` },
        ]}
      />
      <div className="flex items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => navigate(section?.workshop_id ? `/workshop/${section.workshop_id}` : '/')}
            className="p-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-gray-700 shrink-0"
            title="Назад к цеху"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h2 className="text-xl md:text-2xl font-bold truncate pr-2">{section?.name}</h2>
        </div>
        <div className="flex gap-2 shrink-0">
          {section && isAdmin && (
            <>
              <button
                onClick={() => setEditingSection(true)}
                className="flex items-center gap-1.5 px-3 py-2.5 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm"
                title="Редактировать участок"
              >
                <Pencil className="w-4 h-4" />
                <span className="hidden sm:inline">Редактировать</span>
              </button>
              <button
                onClick={handleDeleteSection}
                className="flex items-center gap-1.5 px-3 py-2.5 border border-red-300 text-red-600 rounded-lg hover:bg-red-50 text-sm"
                title="Удалить участок"
              >
                <Trash2 className="w-4 h-4" />
                <span className="hidden sm:inline">Удалить</span>
              </button>
            </>
          )}
          <button
            onClick={() => setShowLineForm(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium shrink-0"
          >
            <Plus className="w-4 h-4" />
            Линия
          </button>
        </div>
      </div>

      {section && (
        <div className="bg-white rounded-xl border border-gray-200 p-4 md:p-5 mb-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <div className="text-xs text-gray-400">Участок</div>
              <h3 className="text-base md:text-lg font-semibold">{section.name}</h3>
            </div>
            <div className="text-sm text-gray-500">
              Линий: <span className="font-semibold text-gray-800">{lines.length}</span>
            </div>
          </div>

          <div className="pt-3 border-t border-gray-100">
            <AuditBlock
              createdBy={section.created_by}
              createdByUser={section.created_by_user}
              createdAt={section.created_at}
              updatedBy={section.updated_by}
              updatedByUser={section.updated_by_user}
              updatedAt={section.updated_at}
            />
          </div>
        </div>
      )}

      {lines.length === 0 ? (
        <div className="text-center py-16">
          <Inbox className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500">В участке нет линий. Добавьте первую линию.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
          {lines.map((line) => (
            <Link
              key={line.id}
              to={`/line/${line.id}`}
              className="flex items-center justify-between bg-white rounded-xl border border-gray-200 p-4 md:p-5 hover:shadow-md hover:border-blue-300 transition-all group"
            >
              <div className="flex items-baseline gap-2.5 min-w-0 pr-3">
                <span className="text-base md:text-lg font-semibold group-hover:text-blue-600 truncate">
                  {line.name}
                </span>
                {line.description && (
                  <span className="text-sm font-normal italic text-gray-400 truncate pr-1.5">
                    {line.description}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isAdmin && (
                  <button
                    onClick={(e) => handleDeleteLine(e, line.id, line.name)}
                    className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-md"
                    title="Удалить линию"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <ArrowRight className="w-5 h-5 text-gray-400 group-hover:text-blue-600 transition-colors" />
              </div>
            </Link>
          ))}
        </div>
      )}

      {showLineForm && section && (
        <LineForm
          workshopId={section.workshop_id}
          sectionId={section.id}
          onClose={() => setShowLineForm(false)}
        />
      )}

      {editingSection && section && (
        <SectionForm
          workshopId={section.workshop_id}
          initialData={section}
          onClose={() => setEditingSection(false)}
        />
      )}
    </div>
  )
}
