import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { useWorkshop, useDeleteWorkshop } from '@/hooks/useWorkshops'
import { useSections, useDeleteSection } from '@/hooks/useSections'
import { useLines, useDeleteLine } from '@/hooks/useLines'
import { supabase } from '@/lib/supabase'
import { Breadcrumb } from '@/components/Breadcrumb'
import { LineForm } from '@/components/LineForm'
import { SectionForm } from '@/components/SectionForm'
import { WorkshopForm } from '@/components/WorkshopForm'
import { AuditBlock } from '@/components/AuditBlock'
import { VideoSurveillanceView } from '@/components/VideoSurveillanceView'
import { isVideoSurveillanceWorkshop } from '@/hooks/useCctv'
import { Plus, ArrowRight, Inbox, Trash2, Pencil, Layers } from 'lucide-react'
import { useBackButtonHandler } from '@/hooks/useBackButton'

export function WorkshopPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [showLineForm, setShowLineForm] = useState(false)
  const [showSectionForm, setShowSectionForm] = useState(false)
  const [editingWorkshop, setEditingWorkshop] = useState(false)
  const [partsCount, setPartsCount] = useState<Record<string, number>>({})
  const { isAdmin, canModifyInWorkshop, canDeleteInWorkshop } = useAuth()
  const canModify = canModifyInWorkshop(id)
  const canDelete = canDeleteInWorkshop(id)

  useBackButtonHandler(showLineForm, () => setShowLineForm(false))
  useBackButtonHandler(editingWorkshop, () => setEditingWorkshop(false))

  const { data: workshop } = useWorkshop(id)
  const isCctv = isVideoSurveillanceWorkshop(workshop?.name)
  const { data: sections = [] } = useSections(id)
  const { data: lines = [] } = useLines(id)
  const deleteWorkshop = useDeleteWorkshop()
  const deleteSection = useDeleteSection()
  const deleteLine = useDeleteLine()

  useEffect(() => {
    const fetchPartsCount = async () => {
      let { data, error } = await supabase
        .from('parts')
        .select('line_id')
        .is('deleted_at', null)
      if (error) {
        const fallback = await supabase.from('parts').select('line_id')
        data = fallback.data
      }
      if (data) {
        const counts: Record<string, number> = {}
        data.forEach((part) => {
          counts[part.line_id] = (counts[part.line_id] || 0) + 1
        })
        setPartsCount(counts)
      }
    }
    fetchPartsCount()
  }, [])

  const handleDeleteLine = (lineId: string, name: string) => {
    if ((partsCount[lineId] || 0) > 0) {
      alert('Сначала удалите все запчасти из этой линии')
      return
    }
    if (!confirm(`Удалить линию «${name}»? Все запчасти будут удалены.`)) return
    if (!id) return
    deleteLine.mutate({ id: lineId, workshopId: id })
  }

  const directLines = lines.filter((line) => !line.section_id)
  const sectionLinesCount: Record<string, number> = {}
  lines.forEach((line) => {
    if (line.section_id) {
      sectionLinesCount[line.section_id] = (sectionLinesCount[line.section_id] || 0) + 1
    }
  })

  const handleDeleteSection = (e: React.MouseEvent, sectionId: string, sectionName: string) => {
    e.preventDefault()
    e.stopPropagation()
    if ((sectionLinesCount[sectionId] || 0) > 0) {
      alert('Сначала удалите все линии из этого участка')
      return
    }
    if (!confirm(`Удалить участок «${sectionName}»?`)) return
    deleteSection.mutate({ id: sectionId, workshopId: id ?? '' })
  }

  const handleDeleteWorkshop = () => {
    if (!id) return
    if (sections.length > 0 || lines.length > 0) {
      alert('Сначала удалите все участки и линии из этого цеха')
      return
    }
    if (!confirm(`Удалить цех «${workshop?.name}»? Все линии и запчасти будут удалены.`)) return
    deleteWorkshop.mutate(id, {
      onSuccess: () => navigate('/'),
    })
  }

  return (
    <div>
      <Breadcrumb items={[{ label: workshop?.name || '...', path: `/workshop/${id}` }]} />
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-xl md:text-2xl font-bold truncate pr-2">{workshop?.name}</h2>
        <div className="flex gap-2 shrink-0">
          {isAdmin && (
            <>
              <button
                onClick={() => setEditingWorkshop(true)}
                className="flex items-center gap-1.5 px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm"
              >
                <Pencil className="w-4 h-4" />
                <span className="hidden sm:inline">Редактировать</span>
              </button>
              <button
                onClick={handleDeleteWorkshop}
                className={`flex items-center gap-1.5 px-3 py-2 border border-red-200 text-red-600 rounded-lg hover:bg-red-50 text-sm ${lines.length > 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <Trash2 className="w-4 h-4" />
                <span className="hidden sm:inline">Удалить цех</span>
              </button>
            </>
          )}
          {canModify && !isCctv && (
            <>
              <button
                onClick={() => setShowSectionForm(true)}
                className="flex items-center gap-2 px-3 md:px-4 py-2.5 border border-blue-600 text-blue-600 rounded-lg hover:bg-blue-50 text-sm font-medium shrink-0"
              >
                <Plus className="w-4 h-4" />
                Участок
              </button>
              <button
                onClick={() => setShowLineForm(true)}
                className="flex items-center gap-2 px-3 md:px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium shrink-0"
              >
                <Plus className="w-4 h-4" />
                Линия
              </button>
            </>
          )}
        </div>
      </div>

      {isCctv && id ? (
        <VideoSurveillanceView
          workshopId={id}
          canModify={canModify}
          canDelete={canDelete}
        />
      ) : (
        <>
          {workshop && (
            <div className="bg-white border border-gray-200 rounded-xl p-5 md:p-6 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-1">Цех</h3>
              <p className="text-lg font-semibold">{workshop.name}</p>
            </div>
            <div className="flex items-center gap-4 text-sm text-gray-500">
              {sections.length > 0 && (
                <span>
                  Участков: <span className="font-semibold text-gray-800">{sections.length}</span>
                </span>
              )}
              <span>
                Линий: <span className="font-semibold text-gray-800">{lines.length}</span>
              </span>
            </div>
          </div>
          <AuditBlock
            createdBy={workshop.created_by}
            createdAt={workshop.created_at}
            createdByUser={workshop.created_by_user}
            updatedBy={workshop.updated_by}
            updatedAt={workshop.updated_at}
            updatedByUser={workshop.updated_by_user}
          />
        </div>
      )}

      {showSectionForm && id && (
        <SectionForm workshopId={id} onClose={() => setShowSectionForm(false)} />
      )}

      {sections.length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
            Участки
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
            {sections.map((section) => (
              <Link
                key={section.id}
                to={`/section/${section.id}`}
                className="flex items-center justify-between bg-white rounded-xl border border-indigo-200 p-4 md:p-5 hover:shadow-md hover:border-indigo-400 transition-all group"
              >
                <div className="flex items-center gap-3 min-w-0 pr-3">
                  <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg shrink-0">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-base md:text-lg font-semibold group-hover:text-indigo-600 truncate">
                      {section.name}
                    </div>
                    <div className="text-xs text-gray-400">
                      Линий: {sectionLinesCount[section.id] || 0}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {canDelete && (
                    <button
                      onClick={(e) => handleDeleteSection(e, section.id, section.name)}
                      className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-md"
                      title="Удалить участок"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                  <ArrowRight className="w-5 h-5 text-gray-400 group-hover:text-indigo-600 transition-colors" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {sections.length > 0 && directLines.length > 0 && (
        <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
          Линии цеха
        </h3>
      )}

      {sections.length === 0 && directLines.length === 0 ? (
        <div className="text-center py-16">
          <Inbox className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500">Нет участков и линий. Добавьте первую линию или участок.</p>
        </div>
      ) : directLines.length === 0 ? null : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
          {directLines.map((line) => (
            <div key={line.id} className="relative group">
              <Link
                to={`/line/${line.id}`}
                className="block p-5 bg-white border border-gray-200 rounded-xl hover:shadow-md transition-shadow active:bg-gray-50"
              >
                <div className="flex items-center justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <h3 className="font-semibold text-base text-gray-900 max-w-full truncate">
                        {line.name}
                      </h3>
                      {line.description && (
                        <span className="text-sm font-normal italic text-gray-500 line-clamp-2 pr-1.5">
                          {line.description}
                        </span>
                      )}
                    </div>
                    {line.inventory_number && (
                      <p className="text-xs text-gray-400 mt-1">Инв. № {line.inventory_number}</p>
                    )}
                  </div>
                  <ArrowRight className="w-5 h-5 text-gray-400 shrink-0 ml-2" />
                </div>
              </Link>
              {canDelete && (
                <button
                  onClick={() => handleDeleteLine(line.id, line.name)}
                  className={`absolute top-2 right-2 p-2 rounded-lg bg-white/80 text-red-400 hover:text-red-600 hover:bg-red-50 opacity-0 group-hover:opacity-100 transition-opacity ${(partsCount[line.id] || 0) > 0 ? 'opacity-30 cursor-not-allowed' : ''}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
        </>
      )}
      {showLineForm && id && (
        <LineForm workshopId={id} onClose={() => setShowLineForm(false)} />
      )}
      {editingWorkshop && id && workshop && (
        <WorkshopForm
          initialData={{ id, name: workshop.name }}
          onClose={() => setEditingWorkshop(false)}
        />
      )}
    </div>
  )
}
