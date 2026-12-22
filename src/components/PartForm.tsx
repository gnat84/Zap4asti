import { useState, useRef } from 'react'
import { uploadToStorage, type UploadProgressState } from '@/lib/storage'
import { useAuth } from '@/hooks/useAuth'
import { useCreatePart, useUpdatePart } from '@/hooks/useParts'
import { useBatteryThresholds } from '@/hooks/useBatterySettings'
import { useUnsavedClose } from '@/hooks/useUnsavedClose'
import {
  DEFAULT_BATTERY_THRESHOLDS,
  getUserDisplayName,
  syncBatteryMeasurements,
  syncBatteryReplacements,
} from '@/lib/batteries'
import { resolvePhotoUrls, resolveFileUrls, firstUrl, createEmptyPartImage, getFileDisplayName } from '@/lib/utils'
import { CachedImg } from './CachedImg'
import { AutocompleteInput } from './AutocompleteInput'
import { UpsFieldsSection } from './UpsFieldsSection'
import { ImageFieldsSection } from './ImageFieldsSection'
import { UploadProgressBar } from './UploadProgressBar'
import { X, Upload, FileText, Camera } from 'lucide-react'
import type { BatteryMeasurement, BatteryPlacement, BatteryReplacement, Part, PartImageItem } from '@/types'

interface PartFormProps {
  workshopId: string
  lineId: string
  onClose: () => void
  initialData?: Partial<Part> & { id: string; name: string }
}

export function PartForm({ workshopId, lineId, onClose, initialData }: PartFormProps) {
  const { user } = useAuth()
  const { data: thresholds = DEFAULT_BATTERY_THRESHOLDS } = useBatteryThresholds()
  const currentUserDisplay = getUserDisplayName(user)

  const initialCount = initialData?.battery_count ?? null
  const [name, setName] = useState(initialData?.name ?? '')
  const [model, setModel] = useState(initialData?.model ?? '')
  const [description, setDescription] = useState(initialData?.description ?? '')
  const [link, setLink] = useState(initialData?.link ?? '')
  const [inStock, setInStock] = useState(initialData?.in_stock ?? false)
  const [inventoryNumber, setInventoryNumber] = useState(initialData?.inventory_number ?? '')
  const [storageLocation, setStorageLocation] = useState(initialData?.storage_location ?? '')
  const [schemeName, setSchemeName] = useState(initialData?.scheme_name ?? '')
  const [isUps, setIsUps] = useState(initialData?.is_ups ?? false)
  const [isBattery, setIsBattery] = useState(initialData?.is_battery ?? false)
  const [batteryPlacement, setBatteryPlacement] = useState<BatteryPlacement>(
    initialData?.battery_placement ?? 'internal'
  )
  const [batteryModel, setBatteryModel] = useState(initialData?.battery_model ?? '')
  const [batterySize, setBatterySize] = useState(initialData?.battery_size ?? '')
  const [batteryCountStr, setBatteryCountStr] = useState(
    initialCount !== null && initialCount > 0 ? String(initialCount) : ''
  )
  const [replacements, setReplacements] = useState<BatteryReplacement[]>(() =>
    initialCount && initialCount > 0
      ? syncBatteryReplacements(initialCount, initialData?.battery_replacements)
      : []
  )
  const [measurements, setMeasurements] = useState<BatteryMeasurement[]>(() =>
    initialCount && initialCount > 0
      ? syncBatteryMeasurements(initialCount, initialData?.battery_measurements)
      : []
  )
  const [hasImage, setHasImage] = useState(
    Boolean(initialData?.has_image || (initialData?.images && initialData.images.length > 0))
  )
  const [partImages, setPartImages] = useState<PartImageItem[]>(
    () => (initialData?.images ? initialData.images.map((item) => ({ ...item })) : [])
  )
  const [photoUrls, setPhotoUrls] = useState<string[]>(resolvePhotoUrls(initialData ?? {}))
  const [fileUrls, setFileUrls] = useState<string[]>(resolveFileUrls(initialData ?? {}))
  const [fileNames, setFileNames] = useState<Record<string, string>>(initialData?.file_names ?? {})
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [photoProgress, setPhotoProgress] = useState<UploadProgressState | null>(null)
  const [fileProgress, setFileProgress] = useState<UploadProgressState | null>(null)
  const photoRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const initialSnapshotRef = useRef(
    JSON.stringify({
      name: initialData?.name ?? '',
      model: initialData?.model ?? '',
      description: initialData?.description ?? '',
      link: initialData?.link ?? '',
      inStock: initialData?.in_stock ?? false,
      inventoryNumber: initialData?.inventory_number ?? '',
      storageLocation: initialData?.storage_location ?? '',
      schemeName: initialData?.scheme_name ?? '',
      isUps: initialData?.is_ups ?? false,
      isBattery: initialData?.is_battery ?? false,
      batteryPlacement: initialData?.battery_placement ?? 'internal',
      batteryModel: initialData?.battery_model ?? '',
      batterySize: initialData?.battery_size ?? '',
      batteryCountStr: initialCount !== null && initialCount > 0 ? String(initialCount) : '',
      battery_replacements:
        initialCount && initialCount > 0
          ? syncBatteryReplacements(initialCount, initialData?.battery_replacements)
          : [],
      measurements:
        initialCount && initialCount > 0
          ? syncBatteryMeasurements(initialCount, initialData?.battery_measurements)
          : [],
      hasImage: Boolean(initialData?.has_image || (initialData?.images && initialData.images.length > 0)),
      partImages: initialData?.images ? initialData.images.map((item) => ({ ...item })) : [],
      photoUrls: resolvePhotoUrls(initialData ?? {}),
      fileUrls: resolveFileUrls(initialData ?? {}),
      fileNames: initialData?.file_names ?? {},
    })
  )
  const isDirty =
    JSON.stringify({
      name,
      model,
      description,
      link,
      inStock,
      inventoryNumber,
      storageLocation,
      schemeName,
      isUps,
      isBattery,
      batteryPlacement,
      batteryModel,
      batterySize,
      batteryCountStr,
      replacements,
      measurements,
      hasImage,
      partImages,
      photoUrls,
      fileUrls,
      fileNames,
    }) !== initialSnapshotRef.current
  const requestClose = useUnsavedClose(isDirty, onClose)

  const createPart = useCreatePart()
  const updatePart = useUpdatePart()

  const uploadBatchWithProgress = async (
    files: File[],
    folder: string,
    setProgress: (state: UploadProgressState | null) => void,
    onUrl: (url: string, fileName: string) => void
  ) => {
    setUploading(true)
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i]
        setProgress({
          fileName: file.name,
          currentIndex: i + 1,
          totalFiles: files.length,
          percent: 0,
        })
        const url = await uploadToStorage(file, folder, 'parts-files', (percent) => {
          setProgress({
            fileName: file.name,
            currentIndex: i + 1,
            totalFiles: files.length,
            percent,
          })
        })
        if (url) onUrl(url, file.name)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка загрузки')
    } finally {
      setProgress(null)
      setUploading(false)
    }
  }

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return
    await uploadBatchWithProgress(Array.from(files), 'photos', setPhotoProgress, (url) => {
      setPhotoUrls((prev) => [...prev, url])
    })
    if (photoRef.current) photoRef.current.value = ''
  }

  const handleCameraUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    await uploadBatchWithProgress([file], 'photos', setPhotoProgress, (url) => {
      setPhotoUrls((prev) => [...prev, url])
    })
    if (cameraRef.current) cameraRef.current.value = ''
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return
    await uploadBatchWithProgress(Array.from(files), 'files', setFileProgress, (url, originalName) => {
      setFileUrls((prev) => [...prev, url])
      setFileNames((prev) => ({ ...prev, [url]: originalName }))
    })
    if (fileRef.current) fileRef.current.value = ''
  }

  const removePhoto = (index: number) => {
    setPhotoUrls(prev => prev.filter((_, i) => i !== index))
  }

  const removeFile = (index: number) => {
    const targetUrl = fileUrls[index]
    setFileUrls(prev => prev.filter((_, i) => i !== index))
    if (targetUrl) {
      setFileNames(prev => {
        const next = { ...prev }
        delete next[targetUrl]
        return next
      })
    }
  }

  const handleBatteryCountChange = (raw: string) => {
    setBatteryCountStr(raw)
    const parsed = parseInt(raw, 10)
    const count = Number.isFinite(parsed) && parsed > 0 ? Math.min(32, parsed) : 0
    setReplacements((prev) => syncBatteryReplacements(count, prev))
    setMeasurements((prev) => syncBatteryMeasurements(count, prev))
  }

  const handleToggleUps = (checked: boolean) => {
    setIsUps(checked)
    if (checked) {
      const wasBattery = isBattery
      setIsBattery(false)
      if (!batteryCountStr || (wasBattery && !initialData?.is_ups)) {
        handleBatteryCountChange('2')
      }
    }
  }

  const handleToggleBattery = (checked: boolean) => {
    setIsBattery(checked)
    if (checked) {
      const wasUps = isUps
      setIsUps(false)
      if (!batteryCountStr || (wasUps && !initialData?.is_battery)) {
        handleBatteryCountChange('1')
      }
    }
  }

  const handleToggleHasImage = (checked: boolean) => {
    setHasImage(checked)
    if (checked && partImages.length === 0) {
      setPartImages([createEmptyPartImage()])
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    const cleanedImages = hasImage
      ? partImages
          .map((img) => ({
            ...img,
            name: img.name?.trim() || null,
            path: img.path.trim(),
            created_at: img.created_at || null,
          }))
          .filter((img) => img.path !== '')
      : []

    if (hasImage && cleanedImages.length === 0) {
      setError('Укажите путь хотя бы к одному образу или снимите галочку «Образ»')
      return
    }

    const hasPowerSource = isUps || isBattery
    const parsedCount = parseInt(batteryCountStr, 10)
    const validCount = Number.isFinite(parsedCount) && parsedCount > 0 ? Math.min(32, parsedCount) : 0

    const basePayload = {
      name,
      model: model.trim() || null,
      description: description || null,
      photo_url: firstUrl(photoUrls),
      photo_urls: photoUrls.length > 0 ? photoUrls : null,
      file_url: firstUrl(fileUrls),
      file_urls: fileUrls.length > 0 ? fileUrls : null,
      file_names: fileNames,
      link: link || null,
      in_stock: inStock,
      inventory_number: inStock ? (inventoryNumber || null) : null,
      storage_location: inStock ? (storageLocation || null) : null,
      scheme_name: schemeName || null,
      is_ups: isUps,
      is_battery: isBattery,
      battery_placement: isUps ? batteryPlacement : null,
      battery_model: hasPowerSource ? (batteryModel.trim() || null) : null,
      battery_size: isUps ? (batterySize.trim() || null) : null,
      battery_count: hasPowerSource && validCount > 0 ? validCount : null,
      battery_replacements:
        hasPowerSource && validCount > 0 ? syncBatteryReplacements(validCount, replacements) : null,
      battery_measurements:
        hasPowerSource && validCount > 0 ? syncBatteryMeasurements(validCount, measurements) : null,
      has_image: hasImage && cleanedImages.length > 0,
      images: hasImage && cleanedImages.length > 0 ? cleanedImages : null,
      workshop_id: workshopId,
      line_id: lineId,
    }

    if (initialData) {
      updatePart.mutate(
        { id: initialData.id, ...basePayload, updated_by: user?.id || null },
        {
          onSuccess: () => onClose(),
          onError: (e) => setError(e.message),
        }
      )
    } else {
      createPart.mutate(
        { ...basePayload, created_by: user?.id || null, updated_by: null },
        {
          onSuccess: () => onClose(),
          onError: (e) => setError(e.message),
        }
      )
    }
  }

  const isLoading = createPart.isPending || updatePart.isPending

  return (
    <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50">
      <div className={`bg-white rounded-t-2xl sm:rounded-lg p-6 w-full ${isUps || isBattery ? 'sm:max-w-2xl' : 'sm:max-w-lg'} sm:m-4 max-h-[90vh] overflow-y-auto`}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">
            {initialData ? 'Редактировать запчасть' : 'Новая запчасть'}
          </h2>
          <button type="button" onClick={requestClose} className="p-1 text-gray-500 hover:text-gray-700">
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm">
              {error}
            </div>
          )}
          <AutocompleteInput
            label="Название"
            value={name}
            onChange={setName}
            fieldName="name"
            enabled={!initialData}
            required
            autoFocus
          />
          <AutocompleteInput
            label="Модель"
            value={model}
            onChange={setModel}
            fieldName="model"
            minChars={0}
          />
          <div className="flex flex-wrap items-center gap-5">
            <label htmlFor="isUps" className="flex items-center gap-2.5 cursor-pointer text-sm font-medium text-gray-700">
              <input
                type="checkbox"
                id="isUps"
                checked={isUps}
                onChange={(e) => handleToggleUps(e.target.checked)}
                className="w-4 h-4 accent-blue-600"
              />
              <span>UPS</span>
            </label>
            <label htmlFor="isBattery" className="flex items-center gap-2.5 cursor-pointer text-sm font-medium text-gray-700">
              <input
                type="checkbox"
                id="isBattery"
                checked={isBattery}
                onChange={(e) => handleToggleBattery(e.target.checked)}
                className="w-4 h-4 accent-teal-600"
              />
              <span>Батарейка</span>
            </label>
            <label htmlFor="hasImage" className="flex items-center gap-2.5 cursor-pointer text-sm font-medium text-gray-700">
              <input
                type="checkbox"
                id="hasImage"
                checked={hasImage}
                onChange={(e) => handleToggleHasImage(e.target.checked)}
                className="w-4 h-4 accent-indigo-600"
              />
              <span>Образ</span>
            </label>
          </div>
          {hasImage && (
            <ImageFieldsSection images={partImages} onChange={setPartImages} />
          )}
          {(isUps || isBattery) && (
            <UpsFieldsSection
              mode={isUps ? 'ups' : 'battery'}
              batteryPlacement={batteryPlacement}
              onBatteryPlacementChange={setBatteryPlacement}
              batteryModel={batteryModel}
              onBatteryModelChange={setBatteryModel}
              batterySize={batterySize}
              onBatterySizeChange={setBatterySize}
              batteryCountStr={batteryCountStr}
              onBatteryCountChange={handleBatteryCountChange}
              replacements={replacements}
              onReplacementsChange={setReplacements}
              measurements={measurements}
              onMeasurementsChange={setMeasurements}
              currentUserDisplay={currentUserDisplay}
              thresholds={thresholds}
            />
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Описание</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-base"
              rows={3}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Наименование на схеме</label>
            <input
              type="text"
              value={schemeName}
              onChange={(e) => setSchemeName(e.target.value)}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-base"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Ссылка</label>
            <input
              type="url"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-base"
              placeholder="https://..."
            />
          </div>
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="inStock"
              checked={inStock}
              onChange={(e) => setInStock(e.target.checked)}
              className="w-4 h-4"
            />
            <label htmlFor="inStock" className="text-sm font-medium text-gray-700">
              Наличие на складе
            </label>
          </div>
          {inStock && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Учётный номер</label>
                <input
                  type="text"
                  value={inventoryNumber}
                  onChange={(e) => setInventoryNumber(e.target.value)}
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-base"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Место хранения</label>
                <input
                  type="text"
                  value={storageLocation}
                  onChange={(e) => setStorageLocation(e.target.value)}
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-base"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Фото</label>
            <input ref={photoRef} type="file" accept="image/*" multiple onChange={handlePhotoUpload} className="sr-only" />
            <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={handleCameraUpload} className="sr-only" />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => photoRef.current?.click()}
                disabled={uploading}
                className="flex-1 flex items-center gap-2 px-4 py-2.5 border border-gray-300 rounded-lg hover:bg-gray-50 justify-center disabled:opacity-50"
              >
                <Upload className="w-4 h-4" />
                {uploading ? 'Загрузка...' : 'Галерея'}
              </button>
              <button
                type="button"
                onClick={() => cameraRef.current?.click()}
                disabled={uploading}
                className="flex-1 flex items-center gap-2 px-4 py-2.5 border border-gray-300 rounded-lg hover:bg-gray-50 justify-center disabled:opacity-50"
              >
                <Camera className="w-4 h-4" />
                {uploading ? 'Загрузка...' : 'Камера'}
              </button>
            </div>
            <UploadProgressBar progress={photoProgress} className="mt-2" />
            {photoUrls.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {photoUrls.map((url, i) => (
                  <div key={i} className="relative group">
                    <CachedImg src={url} alt={`Фото ${i + 1}`} loading="lazy" decoding="async" className="h-20 w-20 object-cover rounded-lg" />
                    <button
                      type="button"
                      onClick={() => removePhoto(i)}
                      className="absolute -top-1.5 -right-1.5 p-1 bg-red-500 text-white rounded-full sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Файлы (PDF и др.)</label>
            <input ref={fileRef} type="file" multiple onChange={handleFileUpload} className="sr-only" />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="flex items-center gap-2 px-4 py-2.5 border border-gray-300 rounded-lg hover:bg-gray-50 w-full justify-center disabled:opacity-50"
            >
              <Upload className="w-4 h-4" />
              {uploading ? 'Загрузка...' : 'Добавить файл'}
            </button>
            <UploadProgressBar progress={fileProgress} className="mt-2" />
            {fileUrls.length > 0 && (
              <div className="mt-2 space-y-1">
                {fileUrls.map((url, i) => {
                  const fileName = getFileDisplayName(url, fileNames, `Файл ${i + 1}`)
                  return (
                    <div key={i} className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg group">
                      <FileText className="w-4 h-4 text-gray-400 shrink-0" />
                      <a href={url} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 truncate flex-1">
                        {fileName}
                      </a>
                      <button
                        type="button"
                        onClick={() => removeFile(i)}
                        className="p-1 text-red-400 hover:text-red-600 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={requestClose}
              className="flex-1 px-4 py-2.5 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg font-medium"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={isLoading || uploading}
              className="flex-1 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 font-medium"
            >
              {isLoading ? 'Сохранение...' : 'Сохранить'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
