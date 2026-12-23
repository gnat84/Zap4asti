import { useState, useMemo } from 'react'
import {
  useCctvObjects,
  useCctvRecorders,
  useCctvCameras,
  useCreateCctvObject,
  useUpdateCctvObject,
  useDeleteCctvObject,
  useCreateCctvRecorder,
  useUpdateCctvRecorder,
  useDeleteCctvRecorder,
  useCreateCctvCamera,
  useUpdateCctvCamera,
  useDeleteCctvCamera,
} from '@/hooks/useCctv'
import { useAuth } from '@/hooks/useAuth'
import { canViewCctv } from '@/lib/permissions'
import { useBackButtonHandler } from '@/hooks/useBackButton'
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  Video,
  Copy,
  Check,
  X,
  Lock,
  Server,
  ChevronDown,
  ChevronRight,
  Building2,
} from 'lucide-react'
import type { CctvObject, CctvRecorder, CctvCamera } from '@/types'

interface VideoSurveillanceViewProps {
  workshopId: string
  canModify: boolean
  canDelete: boolean
}

function toggleSetKey(set: Set<string>, key: string): Set<string> {
  const next = new Set(set)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  return next
}

export function VideoSurveillanceView({
  workshopId,
  canModify,
  canDelete,
}: VideoSurveillanceViewProps) {
  const { user } = useAuth()
  const hasCctvAccess = canViewCctv(user, workshopId)

  const { data: objects = [], isLoading: objectsLoading } = useCctvObjects(
    hasCctvAccess ? workshopId : undefined
  )
  const { data: recorders = [], isLoading: recordersLoading } = useCctvRecorders(
    hasCctvAccess ? workshopId : undefined
  )
  const { data: allCameras = [], isLoading: camerasLoading } = useCctvCameras(
    hasCctvAccess ? workshopId : undefined
  )

  const [search, setSearch] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [expandedObjects, setExpandedObjects] = useState<Set<string>>(() => new Set())
  const [expandedRecorders, setExpandedRecorders] = useState<Set<string>>(() => new Set())

  const [objectModal, setObjectModal] = useState<
    { mode: 'create' } | { mode: 'edit'; item: CctvObject } | null
  >(null)
  const [recorderModal, setRecorderModal] = useState<
    | { mode: 'create'; objectId: string; objectName: string }
    | { mode: 'edit'; item: CctvRecorder; objectName: string }
    | null
  >(null)
  const [cameraModal, setCameraModal] = useState<
    | { mode: 'create'; objectId: string; recorderId: string; label: string }
    | { mode: 'edit'; item: CctvCamera; label: string }
    | null
  >(null)

  const deleteObject = useDeleteCctvObject()
  const deleteRecorder = useDeleteCctvRecorder()
  const deleteCamera = useDeleteCctvCamera()

  useBackButtonHandler(Boolean(objectModal), () => setObjectModal(null))
  useBackButtonHandler(Boolean(recorderModal), () => setRecorderModal(null))
  useBackButtonHandler(Boolean(cameraModal), () => setCameraModal(null))

  const q = search.trim().toLowerCase()
  const isSearchActive = q.length > 0

  const tree = useMemo(() => {
    const recordersByObj = new Map<string, CctvRecorder[]>()
    for (const rec of recorders) {
      const list = recordersByObj.get(rec.object_id) ?? []
      list.push(rec)
      recordersByObj.set(rec.object_id, list)
    }

    const camerasByRec = new Map<string, CctvCamera[]>()
    for (const cam of allCameras) {
      const key = cam.recorder_id || `orphan:${cam.object_id}`
      const list = camerasByRec.get(key) ?? []
      list.push(cam)
      camerasByRec.set(key, list)
    }

    return objects
      .map((obj) => {
        const objRecs = recordersByObj.get(obj.id) ?? []
        const objMatches = q ? obj.name.toLowerCase().includes(q) : true

        const mappedRecs = objRecs
          .map((rec) => {
            const recCams = camerasByRec.get(rec.id) ?? []
            const recMatches = q
              ? [rec.name, rec.ip_address, rec.model].join(' ').toLowerCase().includes(q)
              : true

            const filteredCams =
              !q || objMatches || recMatches
                ? recCams
                : recCams.filter((cam) =>
                    [cam.camera_number, cam.location, cam.ip_address, cam.camera_model]
                      .join(' ')
                      .toLowerCase()
                      .includes(q)
                  )

            if (q && !objMatches && !recMatches && filteredCams.length === 0) {
              return null
            }

            return {
              recorder: rec,
              cameras: filteredCams,
              totalCameras: recCams.length,
            }
          })
          .filter((x): x is NonNullable<typeof x> => x !== null)

        if (q && !objMatches && mappedRecs.length === 0) {
          return null
        }

        const totalCameras = objRecs.reduce(
          (sum, r) => sum + (camerasByRec.get(r.id)?.length ?? 0),
          0
        )

        return {
          object: obj,
          recorders: mappedRecs,
          totalRecorders: objRecs.length,
          totalCameras,
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
  }, [objects, recorders, allCameras, q])

  const handleCopyIp = async (id: string, ip: string) => {
    if (!ip.trim()) return
    try {
      await navigator.clipboard.writeText(ip.trim())
      setCopiedId(id)
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500)
    } catch {
      // clipboard unavailable
    }
  }

  const handleDeleteObject = (e: React.MouseEvent, obj: CctvObject, recCount: number, camCount: number) => {
    e.stopPropagation()
    const msg =
      recCount > 0 || camCount > 0
        ? `Удалить объект «${obj.name}» вместе со всеми регистраторами (${recCount}) и камерами (${camCount})?`
        : `Удалить объект «${obj.name}»?`
    if (!confirm(msg)) return
    deleteObject.mutate({ id: obj.id, workshop_id: workshopId })
  }

  const handleDeleteRecorder = (e: React.MouseEvent, rec: CctvRecorder, camCount: number) => {
    e.stopPropagation()
    const msg =
      camCount > 0
        ? `Удалить регистратор «${rec.name}» вместе со всеми камерами (${camCount})?`
        : `Удалить регистратор «${rec.name}»?`
    if (!confirm(msg)) return
    deleteRecorder.mutate({ id: rec.id, workshop_id: workshopId })
  }

  const handleDeleteCamera = (cam: CctvCamera) => {
    const label = cam.camera_number || cam.location || cam.ip_address || 'камеру'
    if (!confirm(`Удалить камеру «${label}»?`)) return
    deleteCamera.mutate({ id: cam.id, workshop_id: workshopId })
  }

  if (!hasCctvAccess) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-10 text-center">
        <Lock className="w-10 h-10 text-gray-300 mx-auto mb-3" />
        <p className="text-base font-medium text-gray-800">Доступ ограничен</p>
        <p className="text-sm text-gray-500 mt-1">
          Содержимое раздела «Видеонаблюдение» доступно только администраторам и ответственным за этот раздел.
        </p>
      </div>
    )
  }

  const isLoading = objectsLoading || recordersLoading || camerasLoading

  return (
    <div className="space-y-4">
      {/* Верхняя панель управления */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-gray-200 rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-3 text-sm text-gray-600">
          <span>
            Объектов: <strong className="text-gray-900">{objects.length}</strong>
          </span>
          <span>
            Регистраторов: <strong className="text-gray-900">{recorders.length}</strong>
          </span>
          <span>
            Камер: <strong className="text-gray-900">{allCameras.length}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск объекта, регистратора, камеры..."
              className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          {canModify && (
            <button
              type="button"
              onClick={() => setObjectModal({ mode: 'create' })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium shrink-0"
            >
              <Plus className="w-4 h-4" />
              Объект
            </button>
          )}
        </div>
      </div>

      {/* Иерархия: Объект -> Регистратор -> Камера */}
      {isLoading ? (
        <p className="text-sm text-gray-500 py-10 text-center">Загрузка...</p>
      ) : tree.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-10 text-center">
          <Video className="w-10 h-10 text-gray-300 mx-auto mb-2" />
          <p className="text-sm text-gray-500">
            {isSearchActive
              ? 'По вашему запросу ничего не найдено'
              : 'Объекты видеонаблюдения пока не добавлены'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {tree.map(({ object: obj, recorders: objRecs, totalRecorders, totalCameras }, idx) => {
            const objExpanded = isSearchActive || expandedObjects.has(obj.id)
            return (
              <div
                key={obj.id}
                className="bg-white border border-gray-200 rounded-xl overflow-hidden"
              >
                {/* Заголовок объекта */}
                <div
                  onClick={() => setExpandedObjects((prev) => toggleSetKey(prev, obj.id))}
                  className="px-4 py-3 bg-gray-50 flex items-center justify-between gap-2 cursor-pointer hover:bg-gray-100/70 transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    {objExpanded ? (
                      <ChevronDown className="w-4 h-4 text-gray-500 shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-gray-500 shrink-0" />
                    )}
                    <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="text-xs text-gray-400 shrink-0">{idx + 1}.</span>
                    <span className="font-semibold text-gray-900 truncate">{obj.name}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 shrink-0">
                      Рег: {totalRecorders}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-gray-200 text-gray-700 shrink-0">
                      Кам: {totalCameras}
                    </span>
                  </div>

                  {(canModify || canDelete) && (
                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {canModify && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setExpandedObjects((prev) => new Set(prev).add(obj.id))
                              setRecorderModal({
                                mode: 'create',
                                objectId: obj.id,
                                objectName: obj.name,
                              })
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg"
                            title="Добавить регистратор"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Регистратор</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setObjectModal({ mode: 'edit', item: obj })}
                            className="p-1.5 text-gray-400 hover:text-blue-600 rounded-lg"
                            title="Переименовать объект"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={(e) => handleDeleteObject(e, obj, totalRecorders, totalCameras)}
                          className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg"
                          title="Удалить объект"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Список регистраторов объекта */}
                {objExpanded && (
                  <div className="border-t border-gray-200 divide-y divide-gray-100">
                    {objRecs.length === 0 ? (
                      <div className="px-6 py-4 text-sm text-gray-500 flex items-center justify-between">
                        <span>В этом объекте пока нет регистраторов</span>
                        {canModify && (
                          <button
                            type="button"
                            onClick={() =>
                              setRecorderModal({
                                mode: 'create',
                                objectId: obj.id,
                                objectName: obj.name,
                              })
                            }
                            className="text-xs text-blue-600 hover:underline font-medium"
                          >
                            + Добавить регистратор
                          </button>
                        )}
                      </div>
                    ) : (
                      objRecs.map(({ recorder: rec, cameras, totalCameras: recCamTotal }) => {
                        const recExpanded = isSearchActive || expandedRecorders.has(rec.id)
                        return (
                          <div key={rec.id} className="bg-white">
                            {/* Заголовок регистратора */}
                            <div
                              onClick={() =>
                                setExpandedRecorders((prev) => toggleSetKey(prev, rec.id))
                              }
                              className="px-4 py-2.5 pl-7 bg-gray-50/50 flex items-center justify-between gap-2 cursor-pointer hover:bg-gray-100/50 transition-colors"
                            >
                              <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                                {recExpanded ? (
                                  <ChevronDown className="w-4 h-4 text-gray-500 shrink-0" />
                                ) : (
                                  <ChevronRight className="w-4 h-4 text-gray-500 shrink-0" />
                                )}
                                <Server className="w-4 h-4 text-indigo-600 shrink-0" />
                                <span className="text-sm font-semibold text-gray-800 truncate">
                                  {rec.name}
                                </span>
                                {rec.ip_address && (
                                  <span
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      handleCopyIp(`rec-${rec.id}`, rec.ip_address)
                                    }}
                                    className="inline-flex items-center gap-1 font-mono text-xs bg-gray-100 px-2 py-0.5 rounded text-gray-700 hover:bg-gray-200"
                                    title="Нажмите, чтобы скопировать IP регистратора"
                                  >
                                    <span>{rec.ip_address}</span>
                                    {copiedId === `rec-${rec.id}` ? (
                                      <Check className="w-3 h-3 text-green-600" />
                                    ) : (
                                      <Copy className="w-3 h-3 text-gray-400" />
                                    )}
                                  </span>
                                )}
                                {rec.model && (
                                  <span className="text-xs text-gray-500 truncate">
                                    {rec.model}
                                  </span>
                                )}
                                <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-medium shrink-0">
                                  {recCamTotal}
                                </span>
                              </div>

                              {(canModify || canDelete) && (
                                <div
                                  className="flex items-center gap-1 shrink-0"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {canModify && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setExpandedRecorders((prev) => new Set(prev).add(rec.id))
                                          setCameraModal({
                                            mode: 'create',
                                            objectId: obj.id,
                                            recorderId: rec.id,
                                            label: `${obj.name} → ${rec.name}`,
                                          })
                                        }}
                                        className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg"
                                        title="Добавить камеру"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                        <span className="hidden sm:inline">Камера</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setRecorderModal({
                                            mode: 'edit',
                                            item: rec,
                                            objectName: obj.name,
                                          })
                                        }
                                        className="p-1.5 text-gray-400 hover:text-blue-600 rounded-lg"
                                        title="Редактировать регистратор"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  )}
                                  {canDelete && (
                                    <button
                                      type="button"
                                      onClick={(e) => handleDeleteRecorder(e, rec, recCamTotal)}
                                      className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg"
                                      title="Удалить регистратор"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Таблица камер регистратора */}
                            {recExpanded && (
                              <div className="border-t border-gray-100 pl-6 sm:pl-10">
                                {cameras.length === 0 ? (
                                  <p className="text-xs text-gray-500 py-4 px-4">
                                    В этом регистраторе пока нет камер
                                  </p>
                                ) : (
                                  <div className="overflow-x-auto">
                                    <table className="w-full text-sm text-left border-collapse">
                                      <thead>
                                        <tr className="bg-gray-50/80 border-b border-gray-200 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                                          <th className="px-3 py-2.5 whitespace-nowrap">№ камеры</th>
                                          <th className="px-3 py-2.5">Местонахождение</th>
                                          <th className="px-3 py-2.5 whitespace-nowrap">IP</th>
                                          <th className="px-3 py-2.5">Марка/Модель камеры</th>
                                          {(canModify || canDelete) && (
                                            <th className="px-3 py-2.5 text-right whitespace-nowrap">
                                              Действия
                                            </th>
                                          )}
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-gray-100">
                                        {cameras.map((cam) => (
                                          <tr key={cam.id} className="hover:bg-gray-50/70">
                                            <td className="px-3 py-2 font-medium text-gray-900 whitespace-nowrap">
                                              {cam.camera_number || '—'}
                                            </td>
                                            <td className="px-3 py-2 text-gray-700">
                                              {cam.location || '—'}
                                            </td>
                                            <td className="px-3 py-2 whitespace-nowrap">
                                              {cam.ip_address ? (
                                                <span className="inline-flex items-center gap-1.5 font-mono text-xs bg-gray-100 px-2 py-0.5 rounded text-gray-800">
                                                  <span>{cam.ip_address}</span>
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      handleCopyIp(cam.id, cam.ip_address)
                                                    }
                                                    className="text-gray-400 hover:text-blue-600"
                                                    title="Копировать IP"
                                                  >
                                                    {copiedId === cam.id ? (
                                                      <Check className="w-3.5 h-3.5 text-green-600" />
                                                    ) : (
                                                      <Copy className="w-3.5 h-3.5" />
                                                    )}
                                                  </button>
                                                </span>
                                              ) : (
                                                '—'
                                              )}
                                            </td>
                                            <td className="px-3 py-2 text-gray-700">
                                              {cam.camera_model || '—'}
                                            </td>
                                            {(canModify || canDelete) && (
                                              <td className="px-3 py-2 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1">
                                                  {canModify && (
                                                    <button
                                                      type="button"
                                                      onClick={() =>
                                                        setCameraModal({
                                                          mode: 'edit',
                                                          item: cam,
                                                          label: `${obj.name} → ${rec.name}`,
                                                        })
                                                      }
                                                      className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
                                                      title="Редактировать камеру"
                                                    >
                                                      <Pencil className="w-4 h-4" />
                                                    </button>
                                                  )}
                                                  {canDelete && (
                                                    <button
                                                      type="button"
                                                      onClick={() => handleDeleteCamera(cam)}
                                                      className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                                                      title="Удалить камеру"
                                                    >
                                                      <Trash2 className="w-4 h-4" />
                                                    </button>
                                                  )}
                                                </div>
                                              </td>
                                            )}
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )
                      })
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {objectModal && (
        <CctvObjectModal
          workshopId={workshopId}
          initialData={objectModal.mode === 'edit' ? objectModal.item : undefined}
          nextOrder={objects.length}
          onCreated={(created) => setExpandedObjects((prev) => new Set(prev).add(created.id))}
          onClose={() => setObjectModal(null)}
        />
      )}

      {recorderModal && (
        <CctvRecorderModal
          workshopId={workshopId}
          objectId={
            recorderModal.mode === 'edit' ? recorderModal.item.object_id : recorderModal.objectId
          }
          objectName={recorderModal.objectName}
          initialData={recorderModal.mode === 'edit' ? recorderModal.item : undefined}
          nextOrder={recorders.length}
          onCreated={(created) => setExpandedRecorders((prev) => new Set(prev).add(created.id))}
          onClose={() => setRecorderModal(null)}
        />
      )}

      {cameraModal && (
        <CctvCameraModal
          workshopId={workshopId}
          objectId={
            cameraModal.mode === 'edit' ? cameraModal.item.object_id : cameraModal.objectId
          }
          recorderId={
            cameraModal.mode === 'edit'
              ? cameraModal.item.recorder_id ?? ''
              : cameraModal.recorderId
          }
          label={cameraModal.label}
          initialData={cameraModal.mode === 'edit' ? cameraModal.item : undefined}
          nextOrder={allCameras.length}
          onClose={() => setCameraModal(null)}
        />
      )}
    </div>
  )
}

function CctvObjectModal({
  workshopId,
  initialData,
  nextOrder,
  onCreated,
  onClose,
}: {
  workshopId: string
  initialData?: CctvObject
  nextOrder: number
  onCreated?: (obj: CctvObject) => void
  onClose: () => void
}) {
  const [name, setName] = useState(initialData?.name ?? '')
  const [error, setError] = useState('')
  const createObj = useCreateCctvObject()
  const updateObj = useUpdateCctvObject()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!name.trim()) {
      setError('Введите название объекта')
      return
    }
    if (initialData) {
      updateObj.mutate(
        { id: initialData.id, workshop_id: workshopId, name },
        { onSuccess: () => onClose(), onError: (err) => setError(err.message) }
      )
    } else {
      createObj.mutate(
        { workshop_id: workshopId, name, sort_order: nextOrder },
        {
          onSuccess: (created) => {
            onCreated?.(created)
            onClose()
          },
          onError: (err) => setError(err.message),
        }
      )
    }
  }

  const isPending = createObj.isPending || updateObj.isPending

  return (
    <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50">
      <div className="bg-white rounded-t-2xl sm:rounded-lg p-6 w-full sm:max-w-md sm:m-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">
            {initialData ? 'Редактировать объект' : 'Новый объект видеонаблюдения'}
          </h3>
          <button type="button" onClick={onClose} className="p-1 text-gray-500 hover:text-gray-700">
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-2.5 bg-red-50 border border-red-200 rounded text-red-700 text-sm">
              {error}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Название объекта</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Например: Цех №1 или Транспортная проходная"
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-base"
              required
              autoFocus
            />
          </div>
          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg font-medium"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="flex-1 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 font-medium"
            >
              {isPending ? 'Сохранение...' : 'Сохранить'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function CctvRecorderModal({
  workshopId,
  objectId,
  objectName,
  initialData,
  nextOrder,
  onCreated,
  onClose,
}: {
  workshopId: string
  objectId: string
  objectName: string
  initialData?: CctvRecorder
  nextOrder: number
  onCreated?: (rec: CctvRecorder) => void
  onClose: () => void
}) {
  const [name, setName] = useState(initialData?.name ?? '')
  const [ipAddress, setIpAddress] = useState(initialData?.ip_address ?? '')
  const [model, setModel] = useState(initialData?.model ?? '')
  const [error, setError] = useState('')

  const createRec = useCreateCctvRecorder()
  const updateRec = useUpdateCctvRecorder()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!name.trim()) {
      setError('Введите название регистратора')
      return
    }
    if (initialData) {
      updateRec.mutate(
        { id: initialData.id, workshop_id: workshopId, name, ip_address: ipAddress, model },
        { onSuccess: () => onClose(), onError: (err) => setError(err.message) }
      )
    } else {
      createRec.mutate(
        {
          object_id: objectId,
          workshop_id: workshopId,
          name,
          ip_address: ipAddress,
          model,
          sort_order: nextOrder,
        },
        {
          onSuccess: (created) => {
            onCreated?.(created)
            onClose()
          },
          onError: (err) => setError(err.message),
        }
      )
    }
  }

  const isPending = createRec.isPending || updateRec.isPending

  return (
    <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50">
      <div className="bg-white rounded-t-2xl sm:rounded-lg p-6 w-full sm:max-w-md sm:m-4">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-semibold">
              {initialData ? 'Редактировать регистратор' : 'Новый регистратор'}
            </h3>
            <p className="text-xs text-gray-500">{objectName}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-gray-500 hover:text-gray-700">
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {error && (
            <div className="p-2.5 bg-red-50 border border-red-200 rounded text-red-700 text-sm">
              {error}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Название / № регистратора
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Например: Регистратор 1 или NVR-01"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-base"
              required
              autoFocus
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">IP (необязательно)</label>
            <input
              type="text"
              value={ipAddress}
              onChange={(e) => setIpAddress(e.target.value)}
              placeholder="Например: 192.168.1.50"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-base font-mono"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Модель (необязательно)
            </label>
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="Например: Hikvision DS-7732NI-K4"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-base"
            />
          </div>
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
              disabled={isPending}
              className="flex-1 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 font-medium"
            >
              {isPending ? 'Сохранение...' : 'Сохранить'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function CctvCameraModal({
  workshopId,
  objectId,
  recorderId,
  label,
  initialData,
  nextOrder,
  onClose,
}: {
  workshopId: string
  objectId: string
  recorderId: string
  label: string
  initialData?: CctvCamera
  nextOrder: number
  onClose: () => void
}) {
  const [cameraNumber, setCameraNumber] = useState(initialData?.camera_number ?? '')
  const [location, setLocation] = useState(initialData?.location ?? '')
  const [ipAddress, setIpAddress] = useState(initialData?.ip_address ?? '')
  const [cameraModel, setCameraModel] = useState(initialData?.camera_model ?? '')
  const [error, setError] = useState('')

  const createCamera = useCreateCctvCamera()
  const updateCamera = useUpdateCctvCamera()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!cameraNumber.trim() && !location.trim() && !ipAddress.trim() && !cameraModel.trim()) {
      setError('Заполните хотя бы одно поле')
      return
    }
    if (initialData) {
      updateCamera.mutate(
        {
          id: initialData.id,
          workshop_id: workshopId,
          camera_number: cameraNumber,
          location,
          ip_address: ipAddress,
          camera_model: cameraModel,
        },
        { onSuccess: () => onClose(), onError: (err) => setError(err.message) }
      )
    } else {
      createCamera.mutate(
        {
          object_id: objectId,
          recorder_id: recorderId,
          workshop_id: workshopId,
          camera_number: cameraNumber,
          location,
          ip_address: ipAddress,
          camera_model: cameraModel,
          sort_order: nextOrder,
        },
        { onSuccess: () => onClose(), onError: (err) => setError(err.message) }
      )
    }
  }

  const isPending = createCamera.isPending || updateCamera.isPending

  return (
    <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50">
      <div className="bg-white rounded-t-2xl sm:rounded-lg p-6 w-full sm:max-w-md sm:m-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-semibold">
              {initialData ? 'Редактировать камеру' : 'Добавить камеру'}
            </h3>
            <p className="text-xs text-gray-500">{label}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-gray-500 hover:text-gray-700">
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {error && (
            <div className="p-2.5 bg-red-50 border border-red-200 rounded text-red-700 text-sm">
              {error}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">№ камеры</label>
            <input
              type="text"
              value={cameraNumber}
              onChange={(e) => setCameraNumber(e.target.value)}
              placeholder="Например: 1 или CAM-01"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-base"
              autoFocus
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Местонахождение</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Например: Вход в цех, линия розлива"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-base"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">IP</label>
            <input
              type="text"
              value={ipAddress}
              onChange={(e) => setIpAddress(e.target.value)}
              placeholder="Например: 192.168.1.101"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-base font-mono"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Марка/Модель камеры</label>
            <input
              type="text"
              value={cameraModel}
              onChange={(e) => setCameraModel(e.target.value)}
              placeholder="Например: Hikvision DS-2CD2143G2-I"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-base"
            />
          </div>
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
              disabled={isPending}
              className="flex-1 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 font-medium"
            >
              {isPending ? 'Сохранение...' : 'Сохранить'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
