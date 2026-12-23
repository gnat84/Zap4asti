import { useState } from 'react'
import {
  useCreateCctvObject,
  useUpdateCctvObject,
  useCreateCctvRecorder,
  useUpdateCctvRecorder,
  useMoveCctvRecorder,
  useCreateCctvCamera,
  useUpdateCctvCamera,
  useCreateCctvSwitch,
  useUpdateCctvSwitch,
  useCreateCctvAntenna,
  useUpdateCctvAntenna,
} from '@/hooks/useCctv'
import { X } from 'lucide-react'
import type {
  CctvObject,
  CctvRecorder,
  CctvCamera,
  CctvSwitch,
  CctvAntenna,
} from '@/types'

export function CctvObjectModal({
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
    <ModalShell
      title={initialData ? 'Редактировать объект' : 'Новый объект видеонаблюдения'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <ErrorBanner message={error} />
        <Field label="Название объекта">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Например: цех 1 или Транспортная проходная"
            className={INPUT_CLS}
            required
            autoFocus
          />
        </Field>
        <ModalActions isPending={isPending} onClose={onClose} />
      </form>
    </ModalShell>
  )
}

export function CctvRecorderModal({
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
  const [serialNumber, setSerialNumber] = useState(initialData?.serial_number ?? '')
  const [ipAddress, setIpAddress] = useState(initialData?.ip_address ?? '')
  const [model, setModel] = useState(initialData?.model ?? '')
  const [channelsStr, setChannelsStr] = useState(
    initialData?.channels_total != null ? String(initialData.channels_total) : ''
  )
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
    const parsedChannels = channelsStr.trim() ? parseInt(channelsStr.trim(), 10) : null
    const channelsTotal =
      parsedChannels !== null && Number.isFinite(parsedChannels) && parsedChannels > 0
        ? parsedChannels
        : null

    if (initialData) {
      updateRec.mutate(
        {
          id: initialData.id,
          workshop_id: workshopId,
          name,
          serial_number: serialNumber,
          ip_address: ipAddress,
          model,
          channels_total: channelsTotal,
        },
        { onSuccess: () => onClose(), onError: (err) => setError(err.message) }
      )
    } else {
      createRec.mutate(
        {
          object_id: objectId,
          workshop_id: workshopId,
          name,
          serial_number: serialNumber,
          ip_address: ipAddress,
          model,
          channels_total: channelsTotal,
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
    <ModalShell
      title={initialData ? 'Редактировать регистратор' : 'Новый регистратор'}
      subtitle={objectName}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <ErrorBanner message={error} />
        <Field label="Название / № регистратора">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Например: Регистратор 1"
            className={INPUT_CLS}
            required
            autoFocus
          />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="S/N (серийный номер)">
            <input
              type="text"
              value={serialNumber}
              onChange={(e) => setSerialNumber(e.target.value)}
              placeholder="Например: 373P:P3"
              className={`${INPUT_CLS} font-mono`}
            />
          </Field>
          <Field label="Всего каналов">
            <input
              type="number"
              min={1}
              max={256}
              value={channelsStr}
              onChange={(e) => setChannelsStr(e.target.value)}
              placeholder="Например: 16"
              className={INPUT_CLS}
            />
          </Field>
        </div>
        <Field label="IP-адрес">
          <input
            type="text"
            value={ipAddress}
            onChange={(e) => setIpAddress(e.target.value)}
            placeholder="Например: 172.29.0.10"
            className={`${INPUT_CLS} font-mono`}
          />
        </Field>
        <Field label="Марка / модель">
          <input
            type="text"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder="Например: Hikvision"
            className={INPUT_CLS}
          />
        </Field>
        <ModalActions isPending={isPending} onClose={onClose} />
      </form>
    </ModalShell>
  )
}

export function CctvCameraModal({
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
  const [powerConnection, setPowerConnection] = useState(initialData?.power_connection ?? '')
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
          power_connection: powerConnection,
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
          power_connection: powerConnection,
          sort_order: nextOrder,
        },
        { onSuccess: () => onClose(), onError: (err) => setError(err.message) }
      )
    }
  }

  const isPending = createCamera.isPending || updateCamera.isPending

  return (
    <ModalShell
      title={initialData ? 'Редактировать камеру' : 'Добавить камеру'}
      subtitle={label}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <ErrorBanner message={error} />
        <Field label="№ камеры">
          <input
            type="text"
            value={cameraNumber}
            onChange={(e) => setCameraNumber(e.target.value)}
            placeholder="Например: 1"
            className={INPUT_CLS}
            autoFocus
          />
        </Field>
        <Field label="Местонахождение">
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Например: улица (главный вход)"
            className={INPUT_CLS}
          />
        </Field>
        <Field label="IP-адрес">
          <input
            type="text"
            value={ipAddress}
            onChange={(e) => setIpAddress(e.target.value)}
            placeholder="Например: 172.29.0.1"
            className={`${INPUT_CLS} font-mono`}
          />
        </Field>
        <Field label="Марка / модель">
          <input
            type="text"
            value={cameraModel}
            onChange={(e) => setCameraModel(e.target.value)}
            placeholder="Например: Hikvision DS-2CD2023G0-I"
            className={INPUT_CLS}
          />
        </Field>
        <Field label="Питание / связь">
          <input
            type="text"
            value={powerConnection}
            onChange={(e) => setPowerConnection(e.target.value)}
            placeholder="Например: Коммутатор 1 (Порт 4)"
            className={INPUT_CLS}
          />
        </Field>
        <ModalActions isPending={isPending} onClose={onClose} />
      </form>
    </ModalShell>
  )
}

export function CctvSwitchModal({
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
  initialData?: CctvSwitch
  nextOrder: number
  onClose: () => void
}) {
  const [name, setName] = useState(initialData?.name ?? '')
  const [location, setLocation] = useState(initialData?.location ?? '')
  const [ipAddress, setIpAddress] = useState(initialData?.ip_address ?? '')
  const [model, setModel] = useState(initialData?.model ?? '')
  const [portsInfo, setPortsInfo] = useState(initialData?.ports_info ?? '')
  const [error, setError] = useState('')

  const createSwitch = useCreateCctvSwitch()
  const updateSwitch = useUpdateCctvSwitch()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!name.trim()) {
      setError('Введите название коммутатора')
      return
    }
    if (initialData) {
      updateSwitch.mutate(
        {
          id: initialData.id,
          workshop_id: workshopId,
          name,
          location,
          ip_address: ipAddress,
          model,
          ports_info: portsInfo,
        },
        { onSuccess: () => onClose(), onError: (err) => setError(err.message) }
      )
    } else {
      createSwitch.mutate(
        {
          object_id: objectId,
          workshop_id: workshopId,
          name,
          location,
          ip_address: ipAddress,
          model,
          ports_info: portsInfo,
          sort_order: nextOrder,
        },
        { onSuccess: () => onClose(), onError: (err) => setError(err.message) }
      )
    }
  }

  const isPending = createSwitch.isPending || updateSwitch.isPending

  return (
    <ModalShell
      title={initialData ? 'Редактировать коммутатор' : 'Добавить коммутатор'}
      subtitle={objectName}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <ErrorBanner message={error} />
        <Field label="Название">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Например: Коммутатор 1"
            className={INPUT_CLS}
            required
            autoFocus
          />
        </Field>
        <Field label="Место установки">
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Например: Шкаф №1 (цех 1)"
            className={INPUT_CLS}
          />
        </Field>
        <Field label="IP-адрес">
          <input
            type="text"
            value={ipAddress}
            onChange={(e) => setIpAddress(e.target.value)}
            placeholder="Например: 172.29.1.12"
            className={`${INPUT_CLS} font-mono`}
          />
        </Field>
        <Field label="Марка / модель">
          <input
            type="text"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder="Например: Hikvision DS-3E0326P-E"
            className={INPUT_CLS}
          />
        </Field>
        <Field label="Порты (PoE)">
          <input
            type="text"
            value={portsInfo}
            onChange={(e) => setPortsInfo(e.target.value)}
            placeholder="Например: 24xPoE + 2xSFP"
            className={INPUT_CLS}
          />
        </Field>
        <ModalActions isPending={isPending} onClose={onClose} />
      </form>
    </ModalShell>
  )
}

export function CctvAntennaModal({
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
  initialData?: CctvAntenna
  nextOrder: number
  onClose: () => void
}) {
  const [name, setName] = useState(initialData?.name ?? '')
  const [roleType, setRoleType] = useState(initialData?.role_type ?? '')
  const [ipAddress, setIpAddress] = useState(initialData?.ip_address ?? '')
  const [model, setModel] = useState(initialData?.model ?? '')
  const [directionLink, setDirectionLink] = useState(initialData?.direction_link ?? '')
  const [location, setLocation] = useState(initialData?.location ?? '')
  const [error, setError] = useState('')

  const createAntenna = useCreateCctvAntenna()
  const updateAntenna = useUpdateCctvAntenna()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!name.trim()) {
      setError('Введите название антенны / радиомоста')
      return
    }
    if (initialData) {
      updateAntenna.mutate(
        {
          id: initialData.id,
          workshop_id: workshopId,
          name,
          role_type: roleType,
          ip_address: ipAddress,
          model,
          direction_link: directionLink,
          location,
        },
        { onSuccess: () => onClose(), onError: (err) => setError(err.message) }
      )
    } else {
      createAntenna.mutate(
        {
          object_id: objectId,
          workshop_id: workshopId,
          name,
          role_type: roleType,
          ip_address: ipAddress,
          model,
          direction_link: directionLink,
          location,
          sort_order: nextOrder,
        },
        { onSuccess: () => onClose(), onError: (err) => setError(err.message) }
      )
    }
  }

  const isPending = createAntenna.isPending || updateAntenna.isPending

  return (
    <ModalShell
      title={initialData ? 'Редактировать антенну / радиомост' : 'Добавить антенну / радиомост'}
      subtitle={objectName}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <ErrorBanner message={error} />
        <Field label="Название">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Например: Мост Цех-1"
            className={INPUT_CLS}
            required
            autoFocus
          />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Роль / тип">
            <input
              type="text"
              value={roleType}
              onChange={(e) => setRoleType(e.target.value)}
              placeholder="База (AP) или Клиент (Station)"
              className={INPUT_CLS}
            />
          </Field>
          <Field label="IP-адрес">
            <input
              type="text"
              value={ipAddress}
              onChange={(e) => setIpAddress(e.target.value)}
              placeholder="Например: 172.29.2.10"
              className={`${INPUT_CLS} font-mono`}
            />
          </Field>
        </div>
        <Field label="Марка / модель">
          <input
            type="text"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder="Например: Ubiquiti NanoStation 5AC"
            className={INPUT_CLS}
          />
        </Field>
        <Field label="Направление / связь">
          <input
            type="text"
            value={directionLink}
            onChange={(e) => setDirectionLink(e.target.value)}
            placeholder="Например: → Склад (Клиент)"
            className={INPUT_CLS}
          />
        </Field>
        <Field label="Место установки">
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Например: Кровля (мачта)"
            className={INPUT_CLS}
          />
        </Field>
        <ModalActions isPending={isPending} onClose={onClose} />
      </form>
    </ModalShell>
  )
}

export type MoveTarget =
  | { kind: 'recorder'; item: CctvRecorder }
  | { kind: 'switch'; item: CctvSwitch }
  | { kind: 'antenna'; item: CctvAntenna }
  | { kind: 'camera'; item: CctvCamera }

export function CctvMoveModal({
  workshopId,
  target,
  objects,
  recorders,
  onClose,
}: {
  workshopId: string
  target: MoveTarget
  objects: CctvObject[]
  recorders: CctvRecorder[]
  onClose: () => void
}) {
  const [selectedObjectId, setSelectedObjectId] = useState(target.item.object_id)
  const [selectedRecorderId, setSelectedRecorderId] = useState(
    target.kind === 'camera' ? target.item.recorder_id ?? '' : ''
  )
  const [error, setError] = useState('')

  const moveRecorder = useMoveCctvRecorder()
  const updateSwitch = useUpdateCctvSwitch()
  const updateAntenna = useUpdateCctvAntenna()
  const updateCamera = useUpdateCctvCamera()

  const recordersForObject = recorders.filter((r) => r.object_id === selectedObjectId)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (target.kind === 'recorder') {
      moveRecorder.mutate(
        { id: target.item.id, workshop_id: workshopId, target_object_id: selectedObjectId },
        { onSuccess: () => onClose(), onError: (err) => setError(err.message) }
      )
      return
    }

    if (target.kind === 'switch') {
      updateSwitch.mutate(
        { ...target.item, workshop_id: workshopId, object_id: selectedObjectId },
        { onSuccess: () => onClose(), onError: (err) => setError(err.message) }
      )
      return
    }

    if (target.kind === 'antenna') {
      updateAntenna.mutate(
        { ...target.item, workshop_id: workshopId, object_id: selectedObjectId },
        { onSuccess: () => onClose(), onError: (err) => setError(err.message) }
      )
      return
    }

    if (!selectedRecorderId) {
      setError('Выберите регистратор назначения')
      return
    }
    updateCamera.mutate(
      {
        ...target.item,
        workshop_id: workshopId,
        object_id: selectedObjectId,
        recorder_id: selectedRecorderId,
      },
      { onSuccess: () => onClose(), onError: (err) => setError(err.message) }
    )
  }

  const isPending =
    moveRecorder.isPending ||
    updateSwitch.isPending ||
    updateAntenna.isPending ||
    updateCamera.isPending

  return (
    <ModalShell title="Переместить оборудование" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <ErrorBanner message={error} />
        <Field label="Объект назначения">
          <select
            value={selectedObjectId}
            onChange={(e) => {
              const nextObjId = e.target.value
              setSelectedObjectId(nextObjId)
              if (target.kind === 'camera') {
                const firstRec = recorders.find((r) => r.object_id === nextObjId)
                setSelectedRecorderId(firstRec?.id ?? '')
              }
            }}
            className={`${INPUT_CLS} bg-white`}
          >
            {objects.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </Field>
        {target.kind === 'camera' && (
          <Field label="Регистратор назначения">
            <select
              value={selectedRecorderId}
              onChange={(e) => setSelectedRecorderId(e.target.value)}
              className={`${INPUT_CLS} bg-white`}
            >
              {recordersForObject.length === 0 ? (
                <option value="">Нет регистраторов в этом объекте</option>
              ) : (
                recordersForObject.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))
              )}
            </select>
          </Field>
        )}
        <ModalActions isPending={isPending} onClose={onClose} submitLabel="Переместить" />
      </form>
    </ModalShell>
  )
}

const INPUT_CLS =
  'w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm sm:text-base'

function ModalShell({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string
  subtitle?: string
  onClose: () => void
  children: React.ReactNode
}) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50">
      <div className="bg-white rounded-t-2xl sm:rounded-xl p-6 w-full sm:max-w-md sm:m-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
            {subtitle && <p className="text-xs text-gray-500">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} className="p-1 text-gray-500 hover:text-gray-700">
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {children}
    </div>
  )
}

function ErrorBanner({ message }: { message: string }) {
  if (!message) return null
  return (
    <div className="p-2.5 bg-red-50 border border-red-200 rounded text-red-700 text-sm">
      {message}
    </div>
  )
}

function ModalActions({
  isPending,
  onClose,
  submitLabel = 'Сохранить',
}: {
  isPending: boolean
  onClose: () => void
  submitLabel?: string
}) {
  return (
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
        {isPending ? 'Сохранение...' : submitLabel}
      </button>
    </div>
  )
}
