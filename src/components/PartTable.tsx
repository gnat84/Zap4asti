import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { useDeletePart } from '@/hooks/useParts'
import { useGoogleSheetStock } from '@/hooks/useGoogleSheetStock'
import { lookupQuantityByInventoryNumber } from '@/lib/googleSheets'
import { useBackButtonHandler } from '@/hooks/useBackButton'
import { resolvePhotoUrls, resolveFileUrls, firstUrl } from '@/lib/utils'
import { formatAuditAuthor } from './AuditBlock'
import { PartForm } from './PartForm'
import { ImageViewer } from './ImageViewer'
import { BranchPickerModal } from './BranchPickerModal'
import { Pencil, Trash2, ExternalLink, FileText, Package, BatteryCharging, Battery, Copy, HardDrive } from 'lucide-react'
import type { Part } from '@/types'

interface PartTableProps {
  parts: Part[]
}

export function PartTable({ parts }: PartTableProps) {
  const { isAdmin, canModifyInWorkshop, canDeleteInWorkshop } = useAuth()
  const [editingPart, setEditingPart] = useState<Part | null>(null)
  const [copyingPart, setCopyingPart] = useState<Part | null>(null)
  const [viewImage, setViewImage] = useState<string | null>(null)
  const deletePart = useDeletePart()

  const hasStockInventory = parts.some((p) => p.in_stock && p.inventory_number)
  const { data: stockData, isConfigured: isSheetConfigured, isLoading: stockLoading } =
    useGoogleSheetStock(hasStockInventory)

  useBackButtonHandler(Boolean(viewImage), () => setViewImage(null))
  useBackButtonHandler(Boolean(editingPart), () => setEditingPart(null))

  const handleDelete = (part: Part) => {
    if (!confirm('Удалить запчасть?')) return
    deletePart.mutate({ id: part.id, lineId: part.line_id })
  }

  if (parts.length === 0) {
    return (
      <div className="text-center text-gray-500 py-12">
        <Package className="w-12 h-12 mx-auto mb-3 text-gray-300" />
        <p>Нет запчастей</p>
      </div>
    )
  }

  return (
    <>
      <div className="hidden md:block overflow-x-auto border border-gray-100 rounded-xl bg-white">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50/70">
              <th className="text-left py-2.5 px-2.5 text-xs font-semibold text-gray-500 whitespace-nowrap">Название</th>
              <th className="text-left py-2.5 px-2.5 text-xs font-semibold text-gray-500 whitespace-nowrap">Модель</th>
              <th className="text-left py-2.5 px-2.5 text-xs font-semibold text-gray-500 whitespace-nowrap">Описание</th>
              <th className="text-left py-2.5 px-2.5 text-xs font-semibold text-gray-500 whitespace-nowrap">Фото</th>
              <th className="text-left py-2.5 px-2.5 text-xs font-semibold text-gray-500 whitespace-nowrap">Наличие</th>
              <th className="text-left py-2.5 px-2.5 text-xs font-semibold text-gray-500 whitespace-nowrap">Количество</th>
              {isAdmin && <th className="text-left py-2.5 px-2.5 text-xs font-semibold text-gray-500 whitespace-nowrap">Учётный номер</th>}
              {isAdmin && <th className="text-left py-2.5 px-2.5 text-xs font-semibold text-gray-500 whitespace-nowrap">Место хранения</th>}
              <th className="text-left py-2.5 px-2.5 text-xs font-semibold text-gray-500 whitespace-nowrap">Файл</th>
              <th className="text-left py-2.5 px-2.5 text-xs font-semibold text-gray-500 whitespace-nowrap">Ссылка</th>
              {isAdmin && <th className="text-left py-2.5 px-2.5 text-xs font-semibold text-gray-500 whitespace-nowrap">Создатель</th>}
              {isAdmin && <th className="text-left py-2.5 px-2.5 text-xs font-semibold text-gray-500 whitespace-nowrap">Редактор</th>}
              <th className="text-left py-2.5 px-2.5 text-xs font-semibold text-gray-500 whitespace-nowrap">Действия</th>
            </tr>
          </thead>
          <tbody>
            {parts.map((part) => {
              const firstPhoto = firstUrl(resolvePhotoUrls(part))
              const canModify = canModifyInWorkshop(part.workshop_id)
              const canDelete = canDeleteInWorkshop(part.workshop_id)
              const stockQty =
                part.in_stock && part.inventory_number && isSheetConfigured
                  ? lookupQuantityByInventoryNumber(stockData?.stockMap, part.inventory_number)
                  : null
              return (
                <tr
                  key={part.id}
                  className="border-b border-gray-100 hover:bg-gray-50 cursor-pointer"
                  onClick={() => window.location.hash = `#/part/${part.id}`}
                >
                  <td className="py-2.5 px-2.5 font-medium max-w-[200px]">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Link to={`/part/${part.id}`} className="text-blue-600 hover:text-blue-800 hover:underline">
                        {part.name}
                      </Link>
                      {part.is_ups && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-blue-100 text-blue-800">
                          <BatteryCharging className="w-3 h-3" />
                          UPS
                        </span>
                      )}
                      {part.is_battery && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-teal-100 text-teal-800">
                          <Battery className="w-3 h-3" />
                          Батарейка
                        </span>
                      )}
                      {part.has_image && (part.images?.length ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-indigo-100 text-indigo-800">
                          <HardDrive className="w-3 h-3" />
                          Образ
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-2.5 text-sm text-gray-600 max-w-[150px] break-words">{part.model || '—'}</td>
                  <td className="py-2.5 px-2.5 text-sm text-gray-600 max-w-[210px] truncate">{part.description}</td>
                  <td className="py-2.5 px-2.5">
                    {firstPhoto && (
                      <img
                        src={firstPhoto}
                        alt={part.name}
                        className="h-10 w-10 object-cover rounded cursor-pointer shrink-0"
                        onClick={(e) => { e.stopPropagation(); setViewImage(firstPhoto) }}
                      />
                    )}
                  </td>
                  <td className="py-2.5 px-2.5 whitespace-nowrap">
                    <span className={`inline-block px-2 py-0.5 text-xs rounded-full ${
                      part.in_stock
                        ? 'bg-green-100 text-green-800'
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {part.in_stock ? 'В наличии' : 'Нет'}
                    </span>
                  </td>
                  <td className="py-2.5 px-2.5 text-sm text-gray-700 whitespace-nowrap">
                    {part.in_stock && part.inventory_number ? (
                      !isSheetConfigured ? (
                        '—'
                      ) : stockLoading ? (
                        <span className="text-xs text-gray-400">...</span>
                      ) : stockQty !== null ? (
                        <span className="inline-block px-2 py-0.5 text-xs font-semibold rounded bg-blue-50 text-blue-800 border border-blue-200">
                          {stockQty}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400">Нет в табл.</span>
                      )
                    ) : (
                      '—'
                    )}
                  </td>
                  {isAdmin && <td className="py-2.5 px-2.5 text-sm whitespace-nowrap">{part.inventory_number}</td>}
                  {isAdmin && <td className="py-2.5 px-2.5 text-sm max-w-[140px] truncate">{part.storage_location}</td>}
                  <td className="py-2.5 px-2.5" onClick={e => e.stopPropagation()}>
                    {firstUrl(resolveFileUrls(part)) && (
                      <a href={firstUrl(resolveFileUrls(part))!} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-800">
                        <FileText className="w-4 h-4" />
                        {resolveFileUrls(part).length > 1 && <span className="text-xs ml-0.5">({resolveFileUrls(part).length})</span>}
                      </a>
                    )}
                  </td>
                  <td className="py-2.5 px-2.5" onClick={e => e.stopPropagation()}>
                    {part.link && (
                      <a href={part.link} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-800">
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </td>
                  {isAdmin && (
                    <td className="py-2.5 px-2.5 text-xs text-gray-500 max-w-[130px] truncate">
                      {formatAuditAuthor(part.created_by_user, part.created_by)}
                    </td>
                  )}
                  {isAdmin && (
                    <td className="py-2.5 px-2.5 text-xs text-gray-500 max-w-[130px] truncate">
                      {formatAuditAuthor(part.updated_by_user, part.updated_by)}
                    </td>
                  )}
                  <td className="py-2.5 px-2.5 whitespace-nowrap" onClick={e => e.stopPropagation()}>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setCopyingPart(part)}
                        className="text-gray-500 hover:text-gray-700"
                        title="Копировать запчасть"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      {canModify && (
                        <button onClick={() => setEditingPart(part)} className="text-gray-500 hover:text-gray-700" title="Редактировать">
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}
                      {canDelete && (
                        <button onClick={() => handleDelete(part)} className="text-red-500 hover:text-red-700" title="Удалить">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="md:hidden space-y-3">
        {parts.map((part) => {
          const firstPhoto = firstUrl(resolvePhotoUrls(part))
          const canModify = canModifyInWorkshop(part.workshop_id)
          const canDelete = canDeleteInWorkshop(part.workshop_id)
          const stockQty =
            part.in_stock && part.inventory_number && isSheetConfigured
              ? lookupQuantityByInventoryNumber(stockData?.stockMap, part.inventory_number)
              : null
          return (
            <div
              key={part.id}
              className="bg-white border border-gray-200 rounded-lg p-4 cursor-pointer"
              onClick={() => window.location.hash = `#/part/${part.id}`}
            >
              <div className="flex items-start gap-3">
                {firstPhoto ? (
                  <img
                    src={firstPhoto}
                    alt={part.name}
                    className="w-14 h-14 object-cover rounded-lg shrink-0 cursor-pointer"
                    onClick={(e) => { e.stopPropagation(); setViewImage(firstPhoto) }}
                  />
                ) : (
                  <div className="w-14 h-14 bg-gray-100 rounded-lg shrink-0 flex items-center justify-center">
                    <Package className="w-6 h-6 text-gray-400" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Link to={`/part/${part.id}`} onClick={(e) => e.stopPropagation()} className="font-medium text-blue-600 hover:text-blue-800 truncate">
                          {part.name}
                        </Link>
                        {part.is_ups && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-blue-100 text-blue-800 shrink-0">
                            <BatteryCharging className="w-3 h-3" />
                            UPS
                          </span>
                        )}
                        {part.is_battery && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-teal-100 text-teal-800 shrink-0">
                            <Battery className="w-3 h-3" />
                            Батарейка
                          </span>
                        )}
                        {part.has_image && (part.images?.length ?? 0) > 0 && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-indigo-100 text-indigo-800 shrink-0">
                            <HardDrive className="w-3 h-3" />
                            Образ
                          </span>
                        )}
                      </div>
                      {part.model && (
                        <p className="text-xs text-gray-500 mt-0.5 truncate">Модель: {part.model}</p>
                      )}
                    </div>
                    <span className={`shrink-0 px-2 py-0.5 text-xs rounded-full ${
                      part.in_stock
                        ? 'bg-green-100 text-green-800'
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {part.in_stock ? 'В наличии' : 'Нет'}
                    </span>
                  </div>
                  {part.description && (
                    <p className="text-sm text-gray-500 mt-1 line-clamp-2">{part.description}</p>
                  )}
                  <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-xs text-gray-500">
                    {part.in_stock && part.inventory_number && (
                      <span>
                        Кол-во:{' '}
                        <strong className="text-blue-700">
                          {!isSheetConfigured
                            ? '—'
                            : stockLoading
                              ? '...'
                              : stockQty !== null
                                ? stockQty
                                : 'нет в табл.'}
                        </strong>
                      </span>
                    )}
                    {isAdmin && part.inventory_number && (
                      <span>Учётный № {part.inventory_number}</span>
                    )}
                    {isAdmin && part.storage_location && (
                      <span>Место: {part.storage_location}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-3">
                    {firstUrl(resolveFileUrls(part)) && (
                      <a
                        href={firstUrl(resolveFileUrls(part))!}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="flex items-center gap-1 px-2.5 py-1.5 text-xs bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Файл{resolveFileUrls(part).length > 1 ? ` (${resolveFileUrls(part).length})` : ''}
                      </a>
                    )}
                    {part.link && (
                      <a
                        href={part.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="flex items-center gap-1 px-2.5 py-1.5 text-xs bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Ссылка
                      </a>
                    )}
                    <div className="flex-1" />
                    <button
                      onClick={(e) => { e.stopPropagation(); setCopyingPart(part) }}
                      className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-md"
                      title="Копировать запчасть"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    {canModify && (
                      <button
                        onClick={(e) => { e.stopPropagation(); setEditingPart(part) }}
                        className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-md"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    )}
                    {canDelete && (
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDelete(part) }}
                        className="p-2 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-md"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {editingPart && (
        <PartForm
          workshopId={editingPart.workshop_id}
          lineId={editingPart.line_id}
          initialData={editingPart}
          onClose={() => setEditingPart(null)}
        />
      )}
      {copyingPart && (
        <BranchPickerModal
          mode="copy-part"
          part={copyingPart}
          onClose={() => setCopyingPart(null)}
        />
      )}
      {viewImage && (
        <ImageViewer src={viewImage} onClose={() => setViewImage(null)} />
      )}
    </>
  )
}
