import { useState, useMemo, useEffect } from 'react'
import {
  useCctvObjects,
  useCctvCameras,
  useCreateCctvObject,
  useUpdateCctvObject,
  useDeleteCctvObject,
  useCreateCctvCamera,
  useUpdateCctvCamera,
  useDeleteCctvCamera,
} from '@/hooks/useCctv'
import { useAuth } from '@/hooks/useAuth'
import { canViewCctv } from '@/lib/permissions'
import { useBackButtonHandler } from '@/hooks/useBackButton'
import { Plus, Pencil, Trash2, Search, Video, Copy, Check, X, Lock } from 'lucide-react'
import type { CctvObject, CctvCamera } from '@/types'

interface VideoSurveillanceViewProps {
  workshopId: string
  canModify: boolean
  canDelete: boolean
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
  const { data: allCameras = [], isLoading: camerasLoading } = useCctvCameras(
    hasCctvAccess ? workshopId : undefined
  )

  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const [objectModal, setObjectModal] = useState<{ mode: 'create' } | { mode: 'edit'; item: CctvObject } | null>(null)
  const [cameraModal, setCameraModal] = useState<{ mode: 'create' } | { mode: 'edit'; item: CctvCamera } | null>(null)

  const deleteObject = useDeleteCctvObject()
  const deleteCamera = useDeleteCctvCamera()

  useBackButtonHandler(Boolean(objectModal), () => setObjectModal(null))
  useBackButtonHandler(Boolean(cameraModal), () => setCameraModal(null))

  useEffect(() => {
    if (objects.length === 0) {
      setSelectedObjectId(null)
    } else if (!selectedObjectId || !objects.some((o) => o.id === selectedObjectId)) {
      setSelectedObjectId(objects[0].id)
    }
  }, [objects, selectedObjectId])

  const camerasCountByObject = useMemo(() => {
    const map: Record<string, number> = {}
    for (const cam of allCameras) {
      map[cam.object_id] = (map[cam.object_id] || 0) + 1
    }
    return map
  }, [allCameras])

  const selectedObject = objects.find((o) => o.id === selectedObjectId) ?? null

  const visibleCameras = useMemo(() => {
    if (!selectedObjectId) return []
    const q = search.trim().toLowerCase()
    return allCameras.filter((cam) => {
      if (cam.object_id !== selectedObjectId) return false
      if (!q) return true
      return [cam.camera_number, cam.location, cam.ip_address, cam.camera_model]
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [allCameras, selectedObjectId, search])

  const handleCopyIp = async (cameraId: string, ip: string) => {
    if (!ip.trim()) return
    try {
      await navigator.clipboard.writeText(ip.trim())
      setCopiedId(cameraId)
      setTimeout(() => setCopiedId((prev) => (prev === cameraId ? null : prev)), 1500)
    } catch {
      // clipboard unavailable
    }
  }

  const handleDeleteObject = (e: React.MouseEvent, obj: CctvObject) => {
    e.stopPropagation()
    const cnt = camerasCountByObject[obj.id] || 0
    const msg =
      cnt > 0
        ? `Удалить объект «${obj.name}» вместе со всеми камерами (${cnt})?`
        : `Удалить объект «${obj.name}»?`
    if (!confirm(msg)) return
    deleteObject.mutate({ id: obj.id, workshop_id: workshopId })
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

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Левая панель: Список объектов */}
      <div className="lg:col-span-4 xl:col-span-3 bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-gray-800">
            Список объектов ({objects.length})
          </h3>
          {canModify && (
            <button
              type="button"
              onClick={() => setObjectModal({ mode: 'create' })}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5" />
              Объект
            </button>
          )}
        </div>

        {objectsLoading ? (
          <p className="text-sm text-gray-500 p-4 text-center">Загрузка...</p>
        ) : objects.length === 0 ? (
          <div className="p-6 text-center text-sm text-gray-500">
            <Video className="w-8 h-8 text-gray-300 mx-auto mb-2" />
            <p>Объекты пока не добавлены</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {objects.map((obj, idx) => {
              const isSelected = obj.id === selectedObjectId
              const count = camerasCountByObject[obj.id] || 0
              return (
                <div
                  key={obj.id}
                  onClick={() => setSelectedObjectId(obj.id)}
                  className={`px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer transition-colors group ${
                    isSelected
                      ? 'bg-blue-50 text-blue-800 font-medium'
                      : 'hover:bg-gray-50 text-gray-800'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="text-xs text-gray-400 w-5 shrink-0">{idx + 1}.</span>
                    <span className="text-sm truncate">{obj.name}</span>
                    <span
                      className={`text-xs px-1.5 py-0.5 rounded-full shrink-0 ${
                        isSelected
                          ? 'bg-blue-100 text-blue-700'
                          : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {count}
                    </span>
                  </div>
                  {(canModify || canDelete) && (
                    <div className="flex items-center gap-0.5 shrink-0">
                      {canModify && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setObjectModal({ mode: 'edit', item: obj })
                          }}
                          className="p-1 text-gray-400 hover:text-blue-600 rounded"
                          title="Переименовать объект"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={(e) => handleDeleteObject(e, obj)}
                          className="p-1 text-gray-400 hover:text-red-600 rounded"
                          title="Удалить объект"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Правая панель: Таблица камер выбранного объекта */}
      <div className="lg:col-span-8 xl:col-span-9 min-w-0 bg-white border border-gray-200 rounded-xl overflow-hidden">
        {!selectedObject ? (
          <div className="p-10 text-center text-gray-500">
            <Video className="w-10 h-10 text-gray-300 mx-auto mb-2" />
            <p className="text-sm">
              {objects.length === 0
                ? 'Добавьте первый объект слева (например: Цех №1, Транспортная проходная)'
                : 'Выберите объект из списка слева'}
            </p>
          </div>
        ) : (
          <>
            <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-gray-900 truncate">
                  {selectedObject.name}
                </h3>
                <p className="text-xs text-gray-500">
                  Камер: {camerasCountByObject[selectedObject.id] || 0}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative flex-1 sm:w-56">
                  <Search className="w-4 h-4 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Поиск по №, IP, модели..."
                    className="w-full pl-8 pr-3 py-1.5 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                {canModify && (
                  <button
                    type="button"
                    onClick={() => setCameraModal({ mode: 'create' })}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    Камера
                  </button>
                )}
              </div>
            </div>

            {camerasLoading ? (
              <p className="text-sm text-gray-500 p-8 text-center">Загрузка камер...</p>
            ) : visibleCameras.length === 0 ? (
              <div className="p-10 text-center text-sm text-gray-500">
                {search.trim()
                  ? 'Камеры по запросу не найдены'
                  : 'В этом объекте пока нет камер'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50/80 border-b border-gray-200 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      <th className="px-4 py-3 whitespace-nowrap">№ камеры</th>
                      <th className="px-4 py-3">Местонахождение</th>
                      <th className="px-4 py-3 whitespace-nowrap">IP</th>
                      <th className="px-4 py-3">Марка/Модель камеры</th>
                      {(canModify || canDelete) && (
                        <th className="px-3 py-3 text-right whitespace-nowrap">Действия</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {visibleCameras.map((cam) => (
                      <tr key={cam.id} className="hover:bg-gray-50/70">
                        <td className="px-4 py-2.5 font-medium text-gray-900 whitespace-nowrap">
                          {cam.camera_number || '—'}
                        </td>
                        <td className="px-4 py-2.5 text-gray-700">
                          {cam.location || '—'}
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          {cam.ip_address ? (
                            <span className="inline-flex items-center gap-1.5 font-mono text-xs bg-gray-100 px-2 py-0.5 rounded text-gray-800">
                              <span>{cam.ip_address}</span>
                              <button
                                type="button"
                                onClick={() => handleCopyIp(cam.id, cam.ip_address)}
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
                        <td className="px-4 py-2.5 text-gray-700">
                          {cam.camera_model || '—'}
                        </td>
                        {(canModify || canDelete) && (
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              {canModify && (
                                <button
                                  type="button"
                                  onClick={() => setCameraModal({ mode: 'edit', item: cam })}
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
          </>
        )}
      </div>

      {objectModal && (
        <CctvObjectModal
          workshopId={workshopId}
          initialData={objectModal.mode === 'edit' ? objectModal.item : undefined}
          nextOrder={objects.length}
          onCreated={(created) => setSelectedObjectId(created.id)}
          onClose={() => setObjectModal(null)}
        />
      )}

      {cameraModal && selectedObject && (
        <CctvCameraModal
          workshopId={workshopId}
          objectId={selectedObject.id}
          objectName={selectedObject.name}
          initialData={cameraModal.mode === 'edit' ? cameraModal.item : undefined}
          nextOrder={visibleCameras.length}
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

function CctvCameraModal({
  workshopId,
  objectId,
  objectName,
  initialData,
  nextOrder,
  onClose,
}: {
  workshopId: string
  objectId: string
  objectName: string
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
