import { useState, useMemo } from 'react'
import {
  useCctvObjects,
  useCctvRecorders,
  useCctvCameras,
  useCctvSwitches,
  useCctvAntennas,
  useDeleteCctvObject,
  useDeleteCctvRecorder,
  useDeleteCctvCamera,
  useDeleteCctvSwitch,
  useDeleteCctvAntenna,
} from '@/hooks/useCctv'
import { useAuth } from '@/hooks/useAuth'
import { canViewCctv } from '@/lib/permissions'
import { useBackButtonHandler } from '@/hooks/useBackButton'
import {
  CctvObjectModal,
  CctvRecorderModal,
  CctvCameraModal,
  CctvSwitchModal,
  CctvAntennaModal,
  CctvMoveModal,
  type MoveTarget,
} from './CctvModals'
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  Video,
  Check,
  Lock,
  Server,
  ChevronDown,
  ChevronRight,
  Building2,
  Network,
  Radio,
  ArrowLeftRight,
  ExternalLink,
} from 'lucide-react'
import type {
  CctvObject,
  CctvRecorder,
  CctvCamera,
  CctvSwitch,
  CctvAntenna,
} from '@/types'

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
  const { data: switches = [], isLoading: switchesLoading } = useCctvSwitches(
    hasCctvAccess ? workshopId : undefined
  )
  const { data: antennas = [], isLoading: antennasLoading } = useCctvAntennas(
    hasCctvAccess ? workshopId : undefined
  )

  const [search, setSearch] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [expandedObjects, setExpandedObjects] = useState<Set<string>>(() => new Set())
  const [expandedSections, setExpandedSections] = useState<Set<string>>(() => new Set())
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
  const [switchModal, setSwitchModal] = useState<
    | { mode: 'create'; objectId: string; objectName: string }
    | { mode: 'edit'; item: CctvSwitch; objectName: string }
    | null
  >(null)
  const [antennaModal, setAntennaModal] = useState<
    | { mode: 'create'; objectId: string; objectName: string }
    | { mode: 'edit'; item: CctvAntenna; objectName: string }
    | null
  >(null)
  const [moveTarget, setMoveTarget] = useState<MoveTarget | null>(null)

  const deleteObject = useDeleteCctvObject()
  const deleteRecorder = useDeleteCctvRecorder()
  const deleteCamera = useDeleteCctvCamera()
  const deleteSwitch = useDeleteCctvSwitch()
  const deleteAntenna = useDeleteCctvAntenna()

  useBackButtonHandler(Boolean(objectModal), () => setObjectModal(null))
  useBackButtonHandler(Boolean(recorderModal), () => setRecorderModal(null))
  useBackButtonHandler(Boolean(cameraModal), () => setCameraModal(null))
  useBackButtonHandler(Boolean(switchModal), () => setSwitchModal(null))
  useBackButtonHandler(Boolean(antennaModal), () => setAntennaModal(null))
  useBackButtonHandler(Boolean(moveTarget), () => setMoveTarget(null))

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

    const switchesByObj = new Map<string, CctvSwitch[]>()
    for (const sw of switches) {
      const list = switchesByObj.get(sw.object_id) ?? []
      list.push(sw)
      switchesByObj.set(sw.object_id, list)
    }

    const antennasByObj = new Map<string, CctvAntenna[]>()
    for (const ant of antennas) {
      const list = antennasByObj.get(ant.object_id) ?? []
      list.push(ant)
      antennasByObj.set(ant.object_id, list)
    }

    return objects
      .map((obj) => {
        const objRecs = recordersByObj.get(obj.id) ?? []
        const objSwitches = switchesByObj.get(obj.id) ?? []
        const objAntennas = antennasByObj.get(obj.id) ?? []
        const objMatches = q ? obj.name.toLowerCase().includes(q) : true

        const mappedRecs = objRecs
          .map((rec) => {
            const recCams = camerasByRec.get(rec.id) ?? []
            const recMatches = q
              ? [rec.name, rec.serial_number, rec.ip_address, rec.model]
                  .join(' ')
                  .toLowerCase()
                  .includes(q)
              : true

            const filteredCams =
              !q || objMatches || recMatches
                ? recCams
                : recCams.filter((cam) =>
                    [
                      cam.camera_number,
                      cam.location,
                      cam.ip_address,
                      cam.camera_model,
                      cam.power_connection,
                    ]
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

        const filteredSwitches =
          !q || objMatches
            ? objSwitches
            : objSwitches.filter((sw) =>
                [sw.name, sw.location, sw.ip_address, sw.model, sw.ports_info]
                  .join(' ')
                  .toLowerCase()
                  .includes(q)
              )

        const filteredAntennas =
          !q || objMatches
            ? objAntennas
            : objAntennas.filter((ant) =>
                [
                  ant.name,
                  ant.role_type,
                  ant.ip_address,
                  ant.model,
                  ant.direction_link,
                  ant.location,
                ]
                  .join(' ')
                  .toLowerCase()
                  .includes(q)
              )

        if (
          q &&
          !objMatches &&
          mappedRecs.length === 0 &&
          filteredSwitches.length === 0 &&
          filteredAntennas.length === 0
        ) {
          return null
        }

        const totalCameras = objRecs.reduce(
          (sum, r) => sum + (camerasByRec.get(r.id)?.length ?? 0),
          0
        )

        return {
          object: obj,
          recorders: mappedRecs,
          switches: filteredSwitches,
          antennas: filteredAntennas,
          totalRecorders: objRecs.length,
          totalCameras,
          totalSwitches: objSwitches.length,
          totalAntennas: objAntennas.length,
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
  }, [objects, recorders, allCameras, switches, antennas, q])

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

  const expandObjectAndSection = (objectId: string, section: 'rec' | 'sw' | 'ant') => {
    setExpandedObjects((prev) => new Set(prev).add(objectId))
    setExpandedSections((prev) => new Set(prev).add(`${objectId}:${section}`))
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

  const isLoading =
    objectsLoading || recordersLoading || camerasLoading || switchesLoading || antennasLoading

  return (
    <div className="space-y-4">
      {/* Верхняя панель статистики, поиска и добавления объекта */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white border border-gray-200 rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-600">
          <span>
            Объектов: <strong className="text-gray-900">{objects.length}</strong>
          </span>
          <span>
            Регистраторов: <strong className="text-gray-900">{recorders.length}</strong>
          </span>
          <span>
            Камер: <strong className="text-gray-900">{allCameras.length}</strong>
          </span>
          <span>
            Коммутаторов: <strong className="text-gray-900">{switches.length}</strong>
          </span>
          <span>
            Антенн: <strong className="text-gray-900">{antennas.length}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 lg:w-72">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск объекта, оборудования, IP, S/N..."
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

      {/* Список объектов */}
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
          {tree.map(
            (
              {
                object: obj,
                recorders: objRecs,
                switches: objSwitches,
                antennas: objAntennas,
                totalRecorders,
                totalCameras,
                totalSwitches,
                totalAntennas,
              },
              idx
            ) => {
              const objExpanded = isSearchActive || expandedObjects.has(obj.id)
              const recSecOpen = isSearchActive || expandedSections.has(`${obj.id}:rec`)
              const swSecOpen = isSearchActive || expandedSections.has(`${obj.id}:sw`)
              const antSecOpen = isSearchActive || expandedSections.has(`${obj.id}:ant`)

              return (
                <div
                  key={obj.id}
                  className="bg-white border border-gray-200 rounded-xl overflow-hidden"
                >
                  {/* Заголовок объекта */}
                  <div
                    onClick={() => setExpandedObjects((prev) => toggleSetKey(prev, obj.id))}
                    className="px-4 py-3 bg-gray-50/80 flex flex-wrap items-center justify-between gap-2 cursor-pointer hover:bg-gray-100/70 transition-colors"
                  >
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      {objExpanded ? (
                        <ChevronDown className="w-4 h-4 text-gray-500 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-gray-500 shrink-0" />
                      )}
                      <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
                      <span className="font-semibold text-gray-900">
                        {idx + 1}. {obj.name}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                        Рег: {totalRecorders}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-gray-200 text-gray-700">
                        Кам: {totalCameras}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 border border-gray-200">
                        Комм: {totalSwitches}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 border border-gray-200">
                        Ант: {totalAntennas}
                      </span>
                    </div>

                    {(canModify || canDelete) && (
                      <div
                        className="flex flex-wrap items-center gap-1.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {canModify && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                expandObjectAndSection(obj.id, 'rec')
                                setRecorderModal({
                                  mode: 'create',
                                  objectId: obj.id,
                                  objectName: obj.name,
                                })
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-md"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Регистратор
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                expandObjectAndSection(obj.id, 'sw')
                                setSwitchModal({
                                  mode: 'create',
                                  objectId: obj.id,
                                  objectName: obj.name,
                                })
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-md"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Коммутатор
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                expandObjectAndSection(obj.id, 'ant')
                                setAntennaModal({
                                  mode: 'create',
                                  objectId: obj.id,
                                  objectName: obj.name,
                                })
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-md"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Антенна
                            </button>
                            <button
                              type="button"
                              onClick={() => setObjectModal({ mode: 'edit', item: obj })}
                              className="p-1.5 text-gray-400 hover:text-blue-600 rounded"
                              title="Редактировать объект"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => {
                              const msg =
                                totalRecorders + totalSwitches + totalAntennas > 0
                                  ? `Удалить объект «${obj.name}» вместе со всем оборудованием?`
                                  : `Удалить объект «${obj.name}»?`
                              if (confirm(msg)) {
                                deleteObject.mutate({ id: obj.id, workshop_id: workshopId })
                              }
                            }}
                            className="p-1.5 text-gray-400 hover:text-red-600 rounded"
                            title="Удалить объект"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Содержимое объекта: Регистраторы, Коммутаторы, Антенны */}
                  {objExpanded && (
                    <div className="border-t border-gray-200 p-3 sm:p-4 space-y-4 bg-white">
                      {/* 1. РЕГИСТРАТОРЫ */}
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSections((prev) => toggleSetKey(prev, `${obj.id}:rec`))
                          }
                          className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-600 hover:text-gray-900 mb-2"
                        >
                          {recSecOpen ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                          <Server className="w-3.5 h-3.5 text-blue-600" />
                          <span>РЕГИСТРАТОРЫ ({objRecs.length})</span>
                        </button>

                        {recSecOpen && (
                          <div className="space-y-2.5 pl-2 sm:pl-4">
                            {objRecs.length === 0 ? (
                              <p className="text-xs text-gray-400 py-1">Нет регистраторов</p>
                            ) : (
                              objRecs.map(({ recorder: rec, cameras, totalCameras: recCamTotal }) => {
                                const recExpanded =
                                  isSearchActive || expandedRecorders.has(rec.id)
                                return (
                                  <div
                                    key={rec.id}
                                    className="border border-gray-200 rounded-lg overflow-hidden"
                                  >
                                    <div
                                      onClick={() =>
                                        setExpandedRecorders((prev) => toggleSetKey(prev, rec.id))
                                      }
                                      className="px-3.5 py-2.5 bg-gray-50/60 flex flex-wrap items-center justify-between gap-2 cursor-pointer hover:bg-gray-100/60"
                                    >
                                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm min-w-0">
                                        {recExpanded ? (
                                          <ChevronDown className="w-4 h-4 text-gray-500 shrink-0" />
                                        ) : (
                                          <ChevronRight className="w-4 h-4 text-gray-500 shrink-0" />
                                        )}
                                        <span className="font-semibold text-gray-900">
                                          {rec.name}
                                        </span>
                                        {rec.serial_number && (
                                          <span className="text-xs text-gray-600">
                                            S/N: <span className="font-mono font-medium text-gray-800">{rec.serial_number}</span>
                                          </span>
                                        )}
                                        {rec.ip_address && (
                                          <span className="text-xs text-gray-600 inline-flex items-center gap-1">
                                            IP:{' '}
                                            <IpBadge
                                              id={`rec-${rec.id}`}
                                              ip={rec.ip_address}
                                              copiedId={copiedId}
                                              onCopy={handleCopyIp}
                                            />
                                          </span>
                                        )}
                                        {rec.model && (
                                          <span className="text-xs font-medium text-gray-800">
                                            {rec.model}
                                          </span>
                                        )}
                                        <span className="text-xs text-gray-500">
                                          Каналов:{' '}
                                          <strong className="text-gray-800">
                                            {recCamTotal}
                                            {rec.channels_total ? ` / ${rec.channels_total}` : ''}
                                          </strong>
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
                                                  setExpandedRecorders((prev) =>
                                                    new Set(prev).add(rec.id)
                                                  )
                                                  setCameraModal({
                                                    mode: 'create',
                                                    objectId: obj.id,
                                                    recorderId: rec.id,
                                                    label: `${obj.name} → ${rec.name}`,
                                                  })
                                                }}
                                                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded"
                                              >
                                                <Plus className="w-3.5 h-3.5" />
                                                Камера
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setMoveTarget({ kind: 'recorder', item: rec })
                                                }
                                                className="p-1 text-gray-400 hover:text-blue-600 rounded"
                                                title="Переместить регистратор"
                                              >
                                                <ArrowLeftRight className="w-3.5 h-3.5" />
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
                                                className="p-1 text-gray-400 hover:text-blue-600 rounded"
                                                title="Редактировать регистратор"
                                              >
                                                <Pencil className="w-3.5 h-3.5" />
                                              </button>
                                            </>
                                          )}
                                          {canDelete && (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const msg =
                                                  recCamTotal > 0
                                                    ? `Удалить регистратор «${rec.name}» вместе со всеми камерами (${recCamTotal})?`
                                                    : `Удалить регистратор «${rec.name}»?`
                                                if (confirm(msg)) {
                                                  deleteRecorder.mutate({
                                                    id: rec.id,
                                                    workshop_id: workshopId,
                                                  })
                                                }
                                              }}
                                              className="p-1 text-gray-400 hover:text-red-600 rounded"
                                              title="Удалить регистратор"
                                            >
                                              <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                          )}
                                        </div>
                                      )}
                                    </div>

                                    {recExpanded && (
                                      <div className="border-t border-gray-200 overflow-x-auto">
                                        {cameras.length === 0 ? (
                                          <p className="text-xs text-gray-400 py-3 px-4">
                                            В этом регистраторе пока нет камер
                                          </p>
                                        ) : (
                                          <table className="w-full text-sm text-left border-collapse">
                                            <thead>
                                              <tr className="bg-gray-50/70 border-b border-gray-200 text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                                                <th className="px-3.5 py-2 whitespace-nowrap">
                                                  № КАМЕРЫ
                                                </th>
                                                <th className="px-3.5 py-2">МЕСТОНАХОЖДЕНИЕ</th>
                                                <th className="px-3.5 py-2 whitespace-nowrap">
                                                  IP-АДРЕС
                                                </th>
                                                <th className="px-3.5 py-2">МАРКА / МОДЕЛЬ</th>
                                                <th className="px-3.5 py-2">ПИТАНИЕ / СВЯЗЬ</th>
                                                {(canModify || canDelete) && (
                                                  <th className="px-3 py-2 text-right whitespace-nowrap">
                                                    ДЕЙСТВИЯ
                                                  </th>
                                                )}
                                              </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100">
                                              {cameras.map((cam) => (
                                                <tr key={cam.id} className="hover:bg-gray-50/60">
                                                  <td className="px-3.5 py-2 font-medium text-gray-900 whitespace-nowrap">
                                                    {cam.camera_number || '—'}
                                                  </td>
                                                  <td className="px-3.5 py-2 text-gray-700">
                                                    {cam.location || '—'}
                                                  </td>
                                                  <td className="px-3.5 py-2 whitespace-nowrap">
                                                    {cam.ip_address ? (
                                                      <IpBadge
                                                        id={`cam-${cam.id}`}
                                                        ip={cam.ip_address}
                                                        copiedId={copiedId}
                                                        onCopy={handleCopyIp}
                                                      />
                                                    ) : (
                                                      '—'
                                                    )}
                                                  </td>
                                                  <td className="px-3.5 py-2 text-gray-700">
                                                    {cam.camera_model || '—'}
                                                  </td>
                                                  <td className="px-3.5 py-2 text-gray-700">
                                                    {cam.power_connection || '—'}
                                                  </td>
                                                  {(canModify || canDelete) && (
                                                    <RowActions
                                                      onMove={
                                                        canModify
                                                          ? () =>
                                                              setMoveTarget({
                                                                kind: 'camera',
                                                                item: cam,
                                                              })
                                                          : undefined
                                                      }
                                                      onEdit={
                                                        canModify
                                                          ? () =>
                                                              setCameraModal({
                                                                mode: 'edit',
                                                                item: cam,
                                                                label: `${obj.name} → ${rec.name}`,
                                                              })
                                                          : undefined
                                                      }
                                                      onDelete={
                                                        canDelete
                                                          ? () => {
                                                              const lbl =
                                                                cam.camera_number ||
                                                                cam.location ||
                                                                'камеру'
                                                              if (
                                                                confirm(`Удалить камеру «${lbl}»?`)
                                                              ) {
                                                                deleteCamera.mutate({
                                                                  id: cam.id,
                                                                  workshop_id: workshopId,
                                                                })
                                                              }
                                                            }
                                                          : undefined
                                                      }
                                                    />
                                                  )}
                                                </tr>
                                              ))}
                                            </tbody>
                                          </table>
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

                      {/* 2. КОММУТАТОРЫ */}
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSections((prev) => toggleSetKey(prev, `${obj.id}:sw`))
                          }
                          className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-600 hover:text-gray-900 mb-2"
                        >
                          {swSecOpen ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                          <Network className="w-3.5 h-3.5 text-emerald-600" />
                          <span>КОММУТАТОРЫ ({objSwitches.length})</span>
                        </button>

                        {swSecOpen && (
                          <div className="pl-2 sm:pl-4">
                            {objSwitches.length === 0 ? (
                              <p className="text-xs text-gray-400 py-1">Нет коммутаторов</p>
                            ) : (
                              <div className="border border-gray-200 rounded-lg overflow-x-auto">
                                <table className="w-full text-sm text-left border-collapse">
                                  <thead>
                                    <tr className="bg-gray-50/70 border-b border-gray-200 text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                                      <th className="px-3.5 py-2">НАЗВАНИЕ</th>
                                      <th className="px-3.5 py-2">МЕСТО УСТАНОВКИ</th>
                                      <th className="px-3.5 py-2 whitespace-nowrap">IP-АДРЕС</th>
                                      <th className="px-3.5 py-2">МАРКА / МОДЕЛЬ</th>
                                      <th className="px-3.5 py-2">ПОРТЫ (PoE)</th>
                                      {(canModify || canDelete) && (
                                        <th className="px-3 py-2 text-right whitespace-nowrap">
                                          ДЕЙСТВИЯ
                                        </th>
                                      )}
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-gray-100">
                                    {objSwitches.map((sw) => (
                                      <tr key={sw.id} className="hover:bg-gray-50/60">
                                        <td className="px-3.5 py-2 font-medium text-gray-900">
                                          {sw.name}
                                        </td>
                                        <td className="px-3.5 py-2 text-gray-700">
                                          {sw.location || '—'}
                                        </td>
                                        <td className="px-3.5 py-2 whitespace-nowrap">
                                          {sw.ip_address ? (
                                            <IpBadge
                                              id={`sw-${sw.id}`}
                                              ip={sw.ip_address}
                                              copiedId={copiedId}
                                              onCopy={handleCopyIp}
                                            />
                                          ) : (
                                            '—'
                                          )}
                                        </td>
                                        <td className="px-3.5 py-2 text-gray-700">
                                          {sw.model || '—'}
                                        </td>
                                        <td className="px-3.5 py-2 text-gray-700">
                                          {sw.ports_info || '—'}
                                        </td>
                                        {(canModify || canDelete) && (
                                          <RowActions
                                            onMove={
                                              canModify
                                                ? () => setMoveTarget({ kind: 'switch', item: sw })
                                                : undefined
                                            }
                                            onEdit={
                                              canModify
                                                ? () =>
                                                    setSwitchModal({
                                                      mode: 'edit',
                                                      item: sw,
                                                      objectName: obj.name,
                                                    })
                                                : undefined
                                            }
                                            onDelete={
                                              canDelete
                                                ? () => {
                                                    if (
                                                      confirm(`Удалить коммутатор «${sw.name}»?`)
                                                    ) {
                                                      deleteSwitch.mutate({
                                                        id: sw.id,
                                                        workshop_id: workshopId,
                                                      })
                                                    }
                                                  }
                                                : undefined
                                            }
                                          />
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

                      {/* 3. АНТЕННЫ / РАДИОМОСТЫ */}
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSections((prev) => toggleSetKey(prev, `${obj.id}:ant`))
                          }
                          className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-600 hover:text-gray-900 mb-2"
                        >
                          {antSecOpen ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                          <Radio className="w-3.5 h-3.5 text-purple-600" />
                          <span>АНТЕННЫ / РАДИОМОСТЫ ({objAntennas.length})</span>
                        </button>

                        {antSecOpen && (
                          <div className="pl-2 sm:pl-4">
                            {objAntennas.length === 0 ? (
                              <p className="text-xs text-gray-400 py-1">Нет антенн / радиомостов</p>
                            ) : (
                              <div className="border border-gray-200 rounded-lg overflow-x-auto">
                                <table className="w-full text-sm text-left border-collapse">
                                  <thead>
                                    <tr className="bg-gray-50/70 border-b border-gray-200 text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                                      <th className="px-3.5 py-2">НАЗВАНИЕ</th>
                                      <th className="px-3.5 py-2">РОЛЬ / ТИП</th>
                                      <th className="px-3.5 py-2 whitespace-nowrap">IP-АДРЕС</th>
                                      <th className="px-3.5 py-2">МАРКА / МОДЕЛЬ</th>
                                      <th className="px-3.5 py-2">НАПРАВЛЕНИЕ / СВЯЗЬ</th>
                                      <th className="px-3.5 py-2">МЕСТО УСТАНОВКИ</th>
                                      {(canModify || canDelete) && (
                                        <th className="px-3 py-2 text-right whitespace-nowrap">
                                          ДЕЙСТВИЯ
                                        </th>
                                      )}
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-gray-100">
                                    {objAntennas.map((ant) => (
                                      <tr key={ant.id} className="hover:bg-gray-50/60">
                                        <td className="px-3.5 py-2 font-medium text-gray-900">
                                          {ant.name}
                                        </td>
                                        <td className="px-3.5 py-2 text-gray-700">
                                          {ant.role_type || '—'}
                                        </td>
                                        <td className="px-3.5 py-2 whitespace-nowrap">
                                          {ant.ip_address ? (
                                            <IpBadge
                                              id={`ant-${ant.id}`}
                                              ip={ant.ip_address}
                                              copiedId={copiedId}
                                              onCopy={handleCopyIp}
                                            />
                                          ) : (
                                            '—'
                                          )}
                                        </td>
                                        <td className="px-3.5 py-2 text-gray-700">
                                          {ant.model || '—'}
                                        </td>
                                        <td className="px-3.5 py-2 text-gray-700">
                                          {ant.direction_link || '—'}
                                        </td>
                                        <td className="px-3.5 py-2 text-gray-700">
                                          {ant.location || '—'}
                                        </td>
                                        {(canModify || canDelete) && (
                                          <RowActions
                                            onMove={
                                              canModify
                                                ? () =>
                                                    setMoveTarget({ kind: 'antenna', item: ant })
                                                : undefined
                                            }
                                            onEdit={
                                              canModify
                                                ? () =>
                                                    setAntennaModal({
                                                      mode: 'edit',
                                                      item: ant,
                                                      objectName: obj.name,
                                                    })
                                                : undefined
                                            }
                                            onDelete={
                                              canDelete
                                                ? () => {
                                                    if (
                                                      confirm(`Удалить антенну «${ant.name}»?`)
                                                    ) {
                                                      deleteAntenna.mutate({
                                                        id: ant.id,
                                                        workshop_id: workshopId,
                                                      })
                                                    }
                                                  }
                                                : undefined
                                            }
                                          />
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
                    </div>
                  )}
                </div>
              )
            }
          )}
        </div>
      )}

      {objectModal && (
        <CctvObjectModal
          workshopId={workshopId}
          initialData={objectModal.mode === 'edit' ? objectModal.item : undefined}
          existingObjects={objects}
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
          existingRecorders={recorders}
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
          existingCameras={allCameras}
          recorderCameras={allCameras.filter(
            (c) =>
              c.recorder_id ===
              (cameraModal.mode === 'edit'
                ? cameraModal.item.recorder_id ?? ''
                : cameraModal.recorderId)
          )}
          objectSwitches={switches.filter(
            (s) =>
              s.object_id ===
              (cameraModal.mode === 'edit' ? cameraModal.item.object_id : cameraModal.objectId)
          )}
          nextOrder={allCameras.length}
          onClose={() => setCameraModal(null)}
        />
      )}

      {switchModal && (
        <CctvSwitchModal
          workshopId={workshopId}
          objectId={
            switchModal.mode === 'edit' ? switchModal.item.object_id : switchModal.objectId
          }
          objectName={switchModal.objectName}
          initialData={switchModal.mode === 'edit' ? switchModal.item : undefined}
          existingSwitches={switches}
          nextOrder={switches.length}
          onClose={() => setSwitchModal(null)}
        />
      )}

      {antennaModal && (
        <CctvAntennaModal
          workshopId={workshopId}
          objectId={
            antennaModal.mode === 'edit' ? antennaModal.item.object_id : antennaModal.objectId
          }
          objectName={antennaModal.objectName}
          initialData={antennaModal.mode === 'edit' ? antennaModal.item : undefined}
          existingAntennas={antennas}
          nextOrder={antennas.length}
          onClose={() => setAntennaModal(null)}
        />
      )}

      {moveTarget && (
        <CctvMoveModal
          workshopId={workshopId}
          target={moveTarget}
          objects={objects}
          recorders={recorders}
          onClose={() => setMoveTarget(null)}
        />
      )}
    </div>
  )
}

function IpBadge({
  id,
  ip,
  copiedId,
  onCopy,
}: {
  id: string
  ip: string
  copiedId: string | null
  onCopy: (id: string, ip: string) => void
}) {
  return (
    <span className="inline-flex items-center gap-1 font-mono text-xs text-gray-800">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onCopy(id, ip)
        }}
        className="hover:text-blue-600 inline-flex items-center gap-1"
        title="Копировать IP"
      >
        <span>{ip}</span>
        {copiedId === id && <Check className="w-3 h-3 text-green-600" />}
      </button>
      <a
        href={`http://${ip.trim()}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className="text-gray-400 hover:text-blue-600"
        title={`Открыть http://${ip.trim()}`}
      >
        <ExternalLink className="w-3 h-3" />
      </a>
    </span>
  )
}

function RowActions({
  onMove,
  onEdit,
  onDelete,
}: {
  onMove?: () => void
  onEdit?: () => void
  onDelete?: () => void
}) {
  return (
    <td className="px-3 py-2 text-right whitespace-nowrap">
      <div className="inline-flex items-center gap-1">
        {onMove && (
          <button
            type="button"
            onClick={onMove}
            className="p-1 text-gray-400 hover:text-blue-600 rounded"
            title="Переместить"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
          </button>
        )}
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            className="p-1 text-gray-400 hover:text-blue-600 rounded"
            title="Редактировать"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
        )}
        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            className="p-1 text-gray-400 hover:text-red-600 rounded"
            title="Удалить"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </td>
  )
}
