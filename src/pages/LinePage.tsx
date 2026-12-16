import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { useLine, useDeleteLine } from '@/hooks/useLines'
import { useWorkshop } from '@/hooks/useWorkshops'
import { useSection } from '@/hooks/useSections'
import { useParts } from '@/hooks/useParts'
import { Breadcrumb } from '@/components/Breadcrumb'
import { LineCard } from '@/components/LineCard'
import { LineForm } from '@/components/LineForm'
import { PartTable } from '@/components/PartTable'
import { PartForm } from '@/components/PartForm'
import { FaultForm } from '@/components/FaultForm'
import { FaultList } from '@/components/FaultList'
import { BranchPickerModal } from '@/components/BranchPickerModal'
import { Pencil, Plus, Trash2, AlertTriangle, FolderInput, Copy } from 'lucide-react'
import { useBackButtonHandler } from '@/hooks/useBackButton'

export function LinePage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [showLineForm, setShowLineForm] = useState(false)
  const [showPartForm, setShowPartForm] = useState(false)
  const [showFaultForm, setShowFaultForm] = useState(false)
  const [branchModal, setBranchModal] = useState<'move-line' | 'copy-line' | null>(null)
  const { canModifyInWorkshop, canDeleteInWorkshop } = useAuth()

  useBackButtonHandler(showLineForm, () => setShowLineForm(false))
  useBackButtonHandler(showPartForm, () => setShowPartForm(false))
  useBackButtonHandler(showFaultForm, () => setShowFaultForm(false))

  const { data: line } = useLine(id)
  const { data: workshop } = useWorkshop(line?.workshop_id)
  const { data: section } = useSection(line?.section_id ?? undefined)
  const { data: parts = [] } = useParts(id)
  const deleteLine = useDeleteLine()

  const canModify = canModifyInWorkshop(line?.workshop_id)
  const canDelete = canDeleteInWorkshop(line?.workshop_id)

  const handleDelete = () => {
    if (!line) return
    if (parts.length > 0) {
      alert('Сначала удалите все запчасти из этой линии')
      return
    }
    if (!confirm(`Удалить линию «${line.name}»? Все запчасти будут удалены.`)) return
    deleteLine.mutate({ id: line.id, workshopId: line.workshop_id }, {
      onSuccess: () =>
        navigate(line.section_id ? `/section/${line.section_id}` : `/workshop/${line.workshop_id}`),
    })
  }

  return (
    <div>
      <Breadcrumb
        items={[
          { label: workshop?.name || '...', path: `/workshop/${line?.workshop_id}` },
          ...(line?.section_id
            ? [{ label: section?.name || '...', path: `/section/${line.section_id}` }]
            : []),
          { label: line?.name || '...', path: `/line/${id}` },
        ]}
      />
      {branchModal === 'move-line' && line && (
        <BranchPickerModal
          mode="move-line"
          line={line}
          onClose={() => setBranchModal(null)}
          onSuccess={() => setBranchModal(null)}
        />
      )}
      {branchModal === 'copy-line' && line && (
        <BranchPickerModal
          mode="copy-line"
          line={line}
          onClose={() => setBranchModal(null)}
          onSuccess={(newLine) => {
            setBranchModal(null)
            navigate(`/line/${newLine.id}`)
          }}
        />
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="text-xl md:text-2xl font-bold truncate">{line?.name}</h2>
        <div className="flex flex-wrap gap-2 shrink-0">
          {line && (
            <>
              {canModify && (
                <button
                  onClick={() => setBranchModal('move-line')}
                  className="flex items-center gap-1.5 px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm"
                  title="Переместить линию"
                >
                  <FolderInput className="w-4 h-4" />
                  <span className="hidden sm:inline">Переместить</span>
                </button>
              )}
              <button
                onClick={() => setBranchModal('copy-line')}
                className="flex items-center gap-1.5 px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm"
                title="Копировать линию"
              >
                <Copy className="w-4 h-4" />
                <span className="hidden sm:inline">Копировать</span>
              </button>
              {canModify && (
                <button
                  onClick={() => setShowLineForm(true)}
                  className="flex items-center gap-1.5 px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm"
                >
                  <Pencil className="w-4 h-4" />
                  <span className="hidden sm:inline">Редактировать</span>
                </button>
              )}
              {canDelete && (
                <button
                  onClick={handleDelete}
                  className={`flex items-center gap-1.5 px-3 py-2 border border-red-200 text-red-600 rounded-lg hover:bg-red-50 text-sm ${parts.length > 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <Trash2 className="w-4 h-4" />
                  <span className="hidden sm:inline">Удалить</span>
                </button>
              )}
            </>
          )}
          {canModify && (
            <>
              <button
                onClick={() => setShowPartForm(true)}
                className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium"
              >
                <Plus className="w-4 h-4" />
                Запчасть
              </button>
              <button
                onClick={() => setShowFaultForm(true)}
                className="flex items-center gap-1.5 px-4 py-2 bg-amber-500 text-white rounded-lg hover:bg-amber-600 text-sm font-medium"
              >
                <AlertTriangle className="w-4 h-4" />
                <span className="hidden sm:inline">Неисправность</span>
              </button>
            </>
          )}
        </div>
      </div>
      {line && <LineCard line={line} parts={parts} />}
      <PartTable parts={parts} />
      {line && <FaultList line={line} />}
      {showLineForm && line && (
        <LineForm
          workshopId={line.workshop_id}
          initialData={line}
          onClose={() => setShowLineForm(false)}
        />
      )}
      {showPartForm && line && (
        <PartForm
          workshopId={line.workshop_id}
          lineId={line.id}
          onClose={() => setShowPartForm(false)}
        />
      )}
      {showFaultForm && line && (
        <FaultForm
          lineId={line.id}
          workshopId={line.workshop_id}
          onClose={() => setShowFaultForm(false)}
        />
      )}
    </div>
  )
}
