import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { usePart, useUpdatePart, useDeletePart } from '@/hooks/useParts'
import { useLine } from '@/hooks/useLines'
import { useWorkshop } from '@/hooks/useWorkshops'
import { useSection } from '@/hooks/useSections'
import { resolvePhotoUrls, resolveFileUrls, firstUrl, formatDate, getFileDisplayName } from '@/lib/utils'
import { useBatteryThresholds } from '@/hooks/useBatterySettings'
import { useGoogleSheetStock } from '@/hooks/useGoogleSheetStock'
import { lookupQuantityByInventoryNumber } from '@/lib/googleSheets'
import {
  DEFAULT_BATTERY_THRESHOLDS,
  classifyBatteryCapacity,
  formatBatteryPlacement,
  syncBatteryMeasurements,
  syncBatteryReplacements,
  type BatteryStatus,
} from '@/lib/batteries'
import { Breadcrumb } from '@/components/Breadcrumb'
import { ImageViewer } from '@/components/ImageViewer'
import { CachedImg } from '@/components/CachedImg'
import { PartForm } from '@/components/PartForm'
import { AuditBlock } from '@/components/AuditBlock'
import { BranchPickerModal } from '@/components/BranchPickerModal'
import {
  FileText,
  ExternalLink,
  Package,
  Pencil,
  Trash2,
  X,
  BatteryCharging,
  Battery,
  Copy,
  HardDrive,
  Check,
  RefreshCw,
} from 'lucide-react'
import { useBackButtonHandler } from '@/hooks/useBackButton'

export function PartDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { canModifyInWorkshop, canDeleteInWorkshop } = useAuth()
  const deletePart = useDeletePart()
  const [viewImage, setViewImage] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [copying, setCopying] = useState(false)
  const [copiedImageKey, setCopiedImageKey] = useState<string | null>(null)

  useBackButtonHandler(Boolean(viewImage), () => setViewImage(null))
  useBackButtonHandler(editing, () => setEditing(false))

  const { data: part, isLoading } = usePart(id)
  const { data: line } = useLine(part?.line_id)
  const { data: workshop } = useWorkshop(line?.workshop_id)
  const { data: section } = useSection(line?.section_id ?? undefined)
  const { data: thresholds = DEFAULT_BATTERY_THRESHOLDS } = useBatteryThresholds()
  const shouldFetchStock = Boolean(part?.in_stock && part?.inventory_number)
  const {
    data: stockData,
    isConfigured: isSheetConfigured,
    isLoading: stockLoading,
    isFetching: stockFetching,
    error: stockError,
    refetch: refetchStock,
  } = useGoogleSheetStock(shouldFetchStock)
  const updatePart = useUpdatePart()

  const canModify = canModifyInWorkshop(part?.workshop_id)
  const canDelete = canDeleteInWorkshop(part?.workshop_id)

  const handleCopyImagePath = async (key: string, path: string) => {
    try {
      await navigator.clipboard.writeText(path)
      setCopiedImageKey(key)
      setTimeout(() => setCopiedImageKey((prev) => (prev === key ? null : prev)), 2000)
    } catch {
      // ignore clipboard errors
    }
  }

  const handleDelete = () => {
    if (!part) return
    if (!confirm(`Удалить запчасть «${part.name}»?`)) return
    deletePart.mutate(
      { id: part.id, lineId: part.line_id },
      {
        onSuccess: () => navigate(`/line/${part.line_id}`),
      }
    )
  }

  const handleDeletePhoto = (url: string) => {
    if (!part) return
    const urls = resolvePhotoUrls(part).filter(u => u !== url)
    updatePart.mutate({
      id: part.id,
      photo_url: firstUrl(urls),
      photo_urls: urls.length > 0 ? urls : null,
    })
  }

  const handleDeleteFile = (url: string) => {
    if (!part) return
    const urls = resolveFileUrls(part).filter(u => u !== url)
    const nextNames = { ...(part.file_names ?? {}) }
    delete nextNames[url]
    updatePart.mutate({
      id: part.id,
      file_url: firstUrl(urls),
      file_urls: urls.length > 0 ? urls : null,
      file_names: nextNames,
    })
  }

  if (isLoading) return <p className="text-gray-500 py-8 text-center">Загрузка...</p>
  if (!part) return <p className="text-gray-500 py-8 text-center">Запчасть не найдена</p>

  const photos = resolvePhotoUrls(part)
  const files = resolveFileUrls(part)
  const hasPowerSource = part.is_ups || part.is_battery
  const upsCount = part.battery_count ?? 0
  const upsReplacements = hasPowerSource && upsCount > 0
    ? syncBatteryReplacements(upsCount, part.battery_replacements)
    : []
  const upsMeasurements = hasPowerSource && upsCount > 0
    ? syncBatteryMeasurements(upsCount, part.battery_measurements)
    : []

  const statusMeta: Record<BatteryStatus, { label: string; className: string }> = {
    good: { label: 'Хороший', className: 'bg-green-100 text-green-800' },
    bad: { label: 'Плохой', className: 'bg-amber-100 text-amber-800' },
    critical: { label: 'Критический', className: 'bg-red-100 text-red-800' },
    unknown: { label: 'Нет замера', className: 'bg-gray-100 text-gray-600' },
  }

  return (
    <div>
      <Breadcrumb
        items={[
          { label: workshop?.name || '...', path: `/workshop/${workshop?.id}` },
          ...(line?.section_id
            ? [{ label: section?.name || '...', path: `/section/${line.section_id}` }]
            : []),
          { label: line?.name || '...', path: `/line/${line?.id}` },
          { label: part.name, path: `/part/${part.id}` },
        ]}
      />
      {copying && (
        <BranchPickerModal
          mode="copy-part"
          part={part}
          onClose={() => setCopying(false)}
          onSuccess={(newPart) => {
            setCopying(false)
            navigate(`/part/${newPart.id}`)
          }}
        />
      )}
      <div className="max-w-2xl">
        <div className="flex items-center justify-between gap-3 mb-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl md:text-2xl font-bold truncate">{part.name}</h2>
              {part.is_ups && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">
                  <BatteryCharging className="w-3.5 h-3.5" />
                  UPS
                </span>
              )}
              {part.is_battery && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded-full bg-teal-100 text-teal-800">
                  <Battery className="w-3.5 h-3.5" />
                  Батарейка
                </span>
              )}
              {part.has_image && (part.images?.length ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded-full bg-indigo-100 text-indigo-800">
                  <HardDrive className="w-3.5 h-3.5" />
                  Образ
                </span>
              )}
            </div>
            {part.model && (
              <p className="text-sm text-gray-500 mt-0.5">Модель: {part.model}</p>
            )}
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              onClick={() => setCopying(true)}
              className="flex items-center gap-1.5 px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm"
              title="Копировать запчасть"
            >
              <Copy className="w-4 h-4" />
              <span className="hidden sm:inline">Копировать</span>
            </button>
            {canModify && (
              <button
                onClick={() => setEditing(true)}
                className="flex items-center gap-1.5 px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm"
              >
                <Pencil className="w-4 h-4" />
                <span className="hidden sm:inline">Редактировать</span>
              </button>
            )}
            {canDelete && (
              <button
                onClick={handleDelete}
                className="flex items-center gap-1.5 px-3 py-2 border border-red-200 text-red-600 rounded-lg hover:bg-red-50 text-sm"
              >
                <Trash2 className="w-4 h-4" />
                <span className="hidden sm:inline">Удалить</span>
              </button>
            )}
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-5 md:p-6 space-y-4">
          {photos.length > 0 ? (
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-2">Фото</h3>
              <div className="flex flex-wrap gap-2">
                {photos.map((url, i) => (
                  <div key={i} className="relative group">
                    <CachedImg
                      src={url}
                      alt={`Фото ${i + 1}`}
                      loading="lazy"
                      decoding="async"
                      className="h-24 w-24 object-cover rounded-lg cursor-pointer hover:opacity-80"
                      onClick={() => setViewImage(url)}
                    />
                    {canModify && (
                      <button
                        onClick={() => handleDeletePhoto(url)}
                        className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="w-full h-32 bg-gray-50 rounded-lg flex items-center justify-center">
              <Package className="w-12 h-12 text-gray-300" />
            </div>
          )}

          {part.model && (
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-1">Модель</h3>
              <p className="text-gray-700">{part.model}</p>
            </div>
          )}

          {hasPowerSource && (
            <div
              className={`border rounded-xl p-4 space-y-3 ${
                part.is_ups ? 'bg-blue-50/50 border-blue-200' : 'bg-teal-50/50 border-teal-200'
              }`}
            >
              <div
                className={`flex items-center gap-2 font-semibold text-sm ${
                  part.is_ups ? 'text-blue-800' : 'text-teal-800'
                }`}
              >
                {part.is_ups ? <BatteryCharging className="w-4 h-4" /> : <Battery className="w-4 h-4" />}
                <span>
                  {part.is_ups ? 'Параметры UPS и элементов питания' : 'Параметры батарейки'}
                </span>
              </div>

              {part.is_ups && part.battery_placement && (
                <div className="text-sm">
                  <span className="block text-xs text-gray-500">Размещение элементов питания</span>
                  <span className="font-medium text-gray-900">
                    {formatBatteryPlacement(part.battery_placement)}
                  </span>
                </div>
              )}

              <div className={`grid grid-cols-1 ${part.is_ups ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-3 text-sm`}>
                <div>
                  <span className="block text-xs text-gray-500">Модель элемента питания</span>
                  <span className="font-medium text-gray-900">{part.battery_model || '—'}</span>
                </div>
                {part.is_ups && (
                  <div>
                    <span className="block text-xs text-gray-500">Размер (ДхШхВ) мм</span>
                    <span className="font-medium text-gray-900">{part.battery_size || '—'}</span>
                  </div>
                )}
                <div>
                  <span className="block text-xs text-gray-500">Количество элементов питания</span>
                  <span className="font-medium text-gray-900">{part.battery_count ?? '—'}</span>
                </div>
              </div>

              {upsReplacements.length > 0 && (
                <div className="pt-2 border-t border-blue-200/70">
                  <h4 className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2">
                    Дата последней замены аккумуляторов
                  </h4>
                  <div className="space-y-1.5">
                    {upsReplacements.map((slot) => (
                      <div
                        key={slot.slot_index}
                        className="flex flex-wrap items-center justify-between gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm"
                      >
                        <span className="font-medium text-gray-800">{slot.slot_label}</span>
                        <div className="text-gray-600 text-xs sm:text-sm">
                          {slot.replaced_at ? formatDate(slot.replaced_at) : 'Не указана'}
                          {slot.replaced_by ? ` • ${slot.replaced_by}` : ''}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {upsMeasurements.length > 0 && (
                <div className="pt-2 border-t border-blue-200/70">
                  <h4 className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2">
                    Последние измерения аккумуляторов
                  </h4>
                  <div className="space-y-1.5">
                    {upsMeasurements.map((slot) => {
                      const status = classifyBatteryCapacity(slot.residual_capacity, thresholds)
                      const meta = statusMeta[status]
                      return (
                        <div
                          key={slot.slot_index}
                          className="flex flex-wrap items-center justify-between gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm"
                        >
                          <span className="font-medium text-gray-800">{slot.slot_label}</span>
                          <div className="flex items-center gap-3 text-xs sm:text-sm">
                            <span className="text-gray-700">
                              Напряжение:{' '}
                              <strong>{slot.voltage !== null ? `${slot.voltage} В` : '—'}</strong>
                            </span>
                            <span className="text-gray-700">
                              Ёмкость:{' '}
                              <strong>
                                {slot.residual_capacity !== null ? `${slot.residual_capacity}%` : '—'}
                              </strong>
                            </span>
                            <span className={`px-2 py-0.5 text-xs rounded-full font-medium ${meta.className}`}>
                              {meta.label}
                            </span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {part.has_image && (part.images?.length ?? 0) > 0 && (
            <div className="border border-indigo-200 bg-indigo-50/50 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center gap-2 font-semibold text-sm text-indigo-900">
                <HardDrive className="w-4 h-4 text-indigo-600" />
                <span>Образы ({part.images!.length})</span>
              </div>
              <div className="space-y-2">
                {part.images!.map((img, idx) => {
                  const key = img.id || String(idx)
                  const isHttp = /^https?:\/\//i.test(img.path.trim())
                  return (
                    <div
                      key={key}
                      className="bg-white border border-indigo-200 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          {img.name && (
                            <span className="font-semibold text-gray-900">{img.name}</span>
                          )}
                          {img.created_at && (
                            <span className="text-gray-500">Создан: {formatDate(img.created_at)}</span>
                          )}
                        </div>
                        <div className="text-xs font-mono text-gray-800 break-all bg-gray-50 px-2 py-1 rounded border border-gray-200">
                          {img.path}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                        <button
                          type="button"
                          onClick={() => handleCopyImagePath(key, img.path)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-gray-300 bg-white rounded-md hover:bg-gray-100 text-xs font-medium text-gray-700"
                        >
                          {copiedImageKey === key ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-green-600" />
                              <span className="text-green-700">Скопировано</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Копировать</span>
                            </>
                          )}
                        </button>
                        {isHttp && (
                          <a
                            href={img.path}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 border border-gray-300 bg-white rounded-md hover:bg-gray-100 text-blue-600"
                            title="Открыть ссылку"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {part.description && (
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-1">Описание</h3>
              <p className="text-gray-700 whitespace-pre-wrap">{part.description}</p>
            </div>
          )}

          {part.scheme_name && (
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-1">Наименование на схеме</h3>
              <p className="text-gray-700">{part.scheme_name}</p>
            </div>
          )}

          <div>
            <h3 className="text-sm font-medium text-gray-500 mb-1">Наличие</h3>
            <span className={`inline-block px-2.5 py-1 text-xs rounded-full ${
              part.in_stock ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
            }`}>
              {part.in_stock ? 'В наличии' : 'Нет на складе'}
            </span>
          </div>

          {part.in_stock && (
            <>
              {part.inventory_number && (
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-1">Учётный номер</h3>
                  <p className="text-gray-700">{part.inventory_number}</p>
                </div>
              )}
              {part.inventory_number && (
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="text-sm font-medium text-gray-500">Количество (Google Таблица)</h3>
                    {isSheetConfigured && (
                      <button
                        type="button"
                        onClick={() => void refetchStock()}
                        disabled={stockFetching}
                        className="p-1 text-gray-400 hover:text-blue-600 rounded"
                        title="Обновить остаток"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${stockFetching ? 'animate-spin' : ''}`} />
                      </button>
                    )}
                  </div>
                  {!isSheetConfigured ? (
                    <p className="text-sm text-gray-400">Таблица не настроена</p>
                  ) : stockLoading ? (
                    <p className="text-sm text-gray-400">Загрузка...</p>
                  ) : stockError ? (
                    <p className="text-sm text-red-600">
                      {stockError instanceof Error ? stockError.message : 'Ошибка загрузки таблицы'}
                    </p>
                  ) : (
                    (() => {
                      const qty = lookupQuantityByInventoryNumber(
                        stockData?.stockMap,
                        part.inventory_number
                      )
                      return qty !== null ? (
                        <span className="inline-block px-2.5 py-1 text-sm font-semibold rounded-md bg-blue-50 text-blue-800 border border-blue-200">
                          {qty}
                        </span>
                      ) : (
                        <p className="text-sm text-gray-500">Не найдено по номеру «{part.inventory_number}»</p>
                      )
                    })()
                  )}
                </div>
              )}
              {part.storage_location && (
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-1">Место хранения</h3>
                  <p className="text-gray-700">{part.storage_location}</p>
                </div>
              )}
            </>
          )}

          {part.link && (
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-1">Ссылка</h3>
              <a
                href={part.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-blue-600 hover:text-blue-800"
              >
                <ExternalLink className="w-4 h-4" />
                Открыть ссылку
              </a>
            </div>
          )}

          {files.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-2">Файлы</h3>
              <div className="space-y-1">
                {files.map((url, i) => {
                  const fileName = getFileDisplayName(url, part.file_names, `Файл ${i + 1}`)
                  return (
                    <div key={i} className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg group">
                      <FileText className="w-4 h-4 text-gray-400 shrink-0" />
                      <a href={url} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 truncate flex-1">
                        {fileName}
                      </a>
                      {canModify && (
                        <button
                          onClick={() => handleDeleteFile(url)}
                          className="p-1 text-red-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          <AuditBlock
            createdBy={part.created_by}
            createdAt={part.created_at}
            createdByUser={part.created_by_user}
            updatedBy={part.updated_by}
            updatedAt={part.updated_at}
            updatedByUser={part.updated_by_user}
          />
        </div>
      </div>

      {viewImage && (
        <ImageViewer src={viewImage} onClose={() => setViewImage(null)} />
      )}

      {editing && line && (
        <PartForm
          workshopId={line.workshop_id}
          lineId={line.id}
          initialData={part}
          onClose={() => setEditing(false)}
        />
      )}
    </div>
  )
}
