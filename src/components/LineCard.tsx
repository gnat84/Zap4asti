import { useState, useMemo, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ImageViewer } from './ImageViewer'
import { CachedImg } from './CachedImg'
import { AuditBlock } from './AuditBlock'
import { UploadProgressBar } from './UploadProgressBar'
import { useBackButtonHandler } from '@/hooks/useBackButton'
import { useAuth } from '@/hooks/useAuth'
import { useUpdateLine } from '@/hooks/useLines'
import { uploadToStorage, type UploadProgressState } from '@/lib/storage'
import {
  resolvePhotoUrls,
  resolveFileUrls,
  resolvePanelPhotoUrls,
  resolveDocFileUrls,
  resolveDocPhotoUrls,
  firstUrl,
  getFileDisplayName,
  formatDate,
} from '@/lib/utils'
import { FileText, ChevronDown, ChevronUp, HardDrive, Copy, Check, ExternalLink, Upload, Camera, X } from 'lucide-react'
import type { Line, Part } from '@/types'

interface LineCardProps {
  line: Line
  parts?: Part[]
}

export function LineCard({ line, parts = [] }: LineCardProps) {
  const [viewImage, setViewImage] = useState<string | null>(null)
  const [showAllPanelPhotos, setShowAllPanelPhotos] = useState(false)
  const [showDocs, setShowDocs] = useState(false)
  const [showImagesList, setShowImagesList] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [docUploadProgress, setDocUploadProgress] = useState<UploadProgressState | null>(null)
  const [docError, setDocError] = useState('')

  const docFileInputRef = useRef<HTMLInputElement>(null)
  const schemeFileInputRef = useRef<HTMLInputElement>(null)
  const docGalleryInputRef = useRef<HTMLInputElement>(null)
  const docCameraInputRef = useRef<HTMLInputElement>(null)

  const { user, canModifyInWorkshop } = useAuth()
  const updateLine = useUpdateLine()
  const canModify = canModifyInWorkshop(line.workshop_id)

  useBackButtonHandler(Boolean(viewImage), () => setViewImage(null))

  const lineImages = useMemo(() => {
    const items: Array<{
      key: string
      partId: string
      partName: string
      partModel: string | null
      imageName?: string | null
      path: string
      createdAt: string | null
    }> = []
    parts.forEach((p) => {
      const list = (p.images ?? []).filter((img) => img.path && img.path.trim() !== '')
      list.forEach((img, idx) => {
        items.push({
          key: `${p.id}-${img.id || idx}`,
          partId: p.id,
          partName: p.name,
          partModel: p.model,
          imageName: img.name,
          path: img.path,
          createdAt: img.created_at,
        })
      })
    })
    return items
  }, [parts])

  const handleCopyPath = async (key: string, path: string) => {
    try {
      await navigator.clipboard.writeText(path)
      setCopiedKey(key)
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000)
    } catch {
      // clipboard unavailable
    }
  }

  const photos = resolvePhotoUrls(line)
  const docFiles = resolveDocFileUrls(line)
  const files = resolveFileUrls(line)
  const docPhotos = resolveDocPhotoUrls(line)
  const panelPhotos = resolvePanelPhotoUrls(line)
  const credentials = line.credentials || []
  const visiblePanelPhotos = showAllPanelPhotos ? panelPhotos : panelPhotos.slice(0, 3)
  const totalDocsCount = docFiles.length + files.length + docPhotos.length

  const handleQuickDocUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'docFile' | 'schemeFile' | 'photo'
  ) => {
    const selected = e.target.files
    if (!selected || selected.length === 0) return
    const list = Array.from(selected)
    setDocError('')
    try {
      const uploadedUrls: string[] = []
      const newNames: Record<string, string> = {}
      for (let i = 0; i < list.length; i++) {
        const file = list[i]
        setDocUploadProgress({
          fileName: file.name,
          currentIndex: i + 1,
          totalFiles: list.length,
          percent: 0,
        })
        const url = await uploadToStorage(file, 'lines', 'parts-files', (percent) => {
          setDocUploadProgress({
            fileName: file.name,
            currentIndex: i + 1,
            totalFiles: list.length,
            percent,
          })
        })
        if (url) {
          uploadedUrls.push(url)
          newNames[url] = file.name
        }
      }
      if (uploadedUrls.length > 0) {
        if (kind === 'docFile') {
          const nextDocFiles = [...docFiles, ...uploadedUrls]
          await updateLine.mutateAsync({
            id: line.id,
            doc_file_urls: nextDocFiles,
            file_names: { ...(line.file_names ?? {}), ...newNames },
            updated_by: user?.id || null,
          })
        } else if (kind === 'schemeFile') {
          const nextFiles = [...files, ...uploadedUrls]
          await updateLine.mutateAsync({
            id: line.id,
            file_url: firstUrl(nextFiles),
            file_urls: nextFiles,
            file_names: { ...(line.file_names ?? {}), ...newNames },
            updated_by: user?.id || null,
          })
        } else {
          const nextDocPhotos = [...docPhotos, ...uploadedUrls]
          await updateLine.mutateAsync({
            id: line.id,
            doc_photo_urls: nextDocPhotos,
            file_names: { ...(line.file_names ?? {}), ...newNames },
            updated_by: user?.id || null,
          })
        }
      }
    } catch (err) {
      setDocError(err instanceof Error ? err.message : 'Ошибка загрузки')
    } finally {
      setDocUploadProgress(null)
      if (e.target) e.target.value = ''
    }
  }

  const handleRemoveDocFile = (url: string, kind: 'docFile' | 'schemeFile') => {
    if (!confirm('Удалить файл из документации?')) return
    const nextNames = { ...(line.file_names ?? {}) }
    delete nextNames[url]
    if (kind === 'docFile') {
      const nextDocFiles = docFiles.filter((u) => u !== url)
      updateLine.mutate({
        id: line.id,
        doc_file_urls: nextDocFiles,
        file_names: nextNames,
        updated_by: user?.id || null,
      })
    } else {
      const nextFiles = files.filter((u) => u !== url)
      updateLine.mutate({
        id: line.id,
        file_url: firstUrl(nextFiles),
        file_urls: nextFiles.length > 0 ? nextFiles : null,
        file_names: nextNames,
        updated_by: user?.id || null,
      })
    }
  }

  const handleRemoveDocPhoto = (url: string) => {
    if (!confirm('Удалить фото из документации?')) return
    const nextPhotos = docPhotos.filter((u) => u !== url)
    const nextNames = { ...(line.file_names ?? {}) }
    delete nextNames[url]
    updateLine.mutate({
      id: line.id,
      doc_photo_urls: nextPhotos,
      file_names: nextNames,
      updated_by: user?.id || null,
    })
  }

  return (
    <>
      <div className="bg-white border border-gray-200 rounded-xl p-5 md:p-6 mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <h3 className="text-sm font-medium text-gray-500 mb-2">Инвентарный номер</h3>
            <p className="text-lg font-semibold mb-4">{line.inventory_number || '—'}</p>
            {line.description && (
              <>
                <h3 className="text-sm font-medium text-gray-500 mb-2">Описание</h3>
                <p className="text-gray-700 whitespace-pre-wrap mb-4">{line.description}</p>
              </>
            )}
            {photos.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {photos.map((url, i) => (
                  <CachedImg
                    key={i}
                    src={url}
                    alt={line.name}
                    loading="lazy"
                    decoding="async"
                    className="h-32 object-cover rounded-lg cursor-pointer hover:opacity-80"
                    onClick={() => setViewImage(url)}
                  />
                ))}
              </div>
            )}
          </div>
          <div>
            <h3 className="text-sm font-medium text-gray-500 mb-2">Шильда производителя</h3>
            <p className="text-gray-700 mb-4 whitespace-pre-wrap">{line.manufacturer_label || '—'}</p>
            {line.manufacturer_photo_url && (
              <CachedImg
                src={line.manufacturer_photo_url}
                alt="Шильда"
                loading="lazy"
                decoding="async"
                className="h-32 object-cover rounded-lg cursor-pointer hover:opacity-80"
                onClick={() => setViewImage(line.manufacturer_photo_url!)}
              />
            )}
          </div>
        </div>

        {(totalDocsCount > 0 || canModify) && (
          <div className="mt-4 pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setShowDocs((prev) => !prev)}
              className="flex items-center justify-between w-full text-left py-1 text-sm font-medium text-gray-700 hover:text-gray-900"
            >
              <span className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-600" />
                <span>Документация ({totalDocsCount})</span>
              </span>
              {showDocs ? (
                <ChevronUp className="w-4 h-4 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0" />
              )}
            </button>

            {showDocs && (
              <div className="mt-3 space-y-3">
                {canModify && (
                  <div className="space-y-2">
                    <input
                      ref={docFileInputRef}
                      type="file"
                      multiple
                      onChange={(e) => handleQuickDocUpload(e, 'docFile')}
                      className="sr-only"
                    />
                    <input
                      ref={schemeFileInputRef}
                      type="file"
                      multiple
                      onChange={(e) => handleQuickDocUpload(e, 'schemeFile')}
                      className="sr-only"
                    />
                    <input
                      ref={docGalleryInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => handleQuickDocUpload(e, 'photo')}
                      className="sr-only"
                    />
                    <input
                      ref={docCameraInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => handleQuickDocUpload(e, 'photo')}
                      className="sr-only"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={Boolean(docUploadProgress) || updateLine.isPending}
                        onClick={() => docFileInputRef.current?.click()}
                        className="flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
                      >
                        <Upload className="w-4 h-4" />
                        Документация (файл)
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(docUploadProgress) || updateLine.isPending}
                        onClick={() => schemeFileInputRef.current?.click()}
                        className="flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
                      >
                        <Upload className="w-4 h-4" />
                        Электросхема (файл)
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(docUploadProgress) || updateLine.isPending}
                        onClick={() => docGalleryInputRef.current?.click()}
                        className="flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
                      >
                        <Upload className="w-4 h-4" />
                        Фото (галерея)
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(docUploadProgress) || updateLine.isPending}
                        onClick={() => docCameraInputRef.current?.click()}
                        className="flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
                      >
                        <Camera className="w-4 h-4" />
                        Камера
                      </button>
                    </div>
                    <UploadProgressBar progress={docUploadProgress} />
                    {docError && (
                      <div className="p-2 bg-red-50 border border-red-200 rounded text-xs text-red-700">
                        {docError}
                      </div>
                    )}
                  </div>
                )}

                {totalDocsCount === 0 && (
                  <p className="text-sm text-gray-400">Файлы и фото документации пока не добавлены</p>
                )}

                {[
                  { title: 'Документация (файлы)', items: docFiles, kind: 'docFile' as const },
                  { title: 'Электросхема (файлы)', items: files, kind: 'schemeFile' as const },
                ]
                  .filter((group) => group.items.length > 0)
                  .map((group) => (
                    <div key={group.kind} className="space-y-1.5">
                      <p className="text-xs font-medium text-gray-500">{group.title}</p>
                      <div className="flex flex-wrap gap-2">
                        {group.items.map((url, i) => {
                          const name = getFileDisplayName(url, line.file_names, `Файл ${i + 1}`)
                          return (
                            <div
                              key={url + i}
                              className="flex items-center gap-1.5 px-3 py-2 text-sm bg-gray-50 text-gray-700 rounded-lg border border-gray-200/70 group"
                            >
                              <a
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-1.5 hover:text-blue-600 min-w-0"
                              >
                                <FileText className="w-4 h-4 text-gray-400 shrink-0" />
                                <span className="truncate max-w-[220px] sm:max-w-xs">{name}</span>
                              </a>
                              {canModify && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveDocFile(url, group.kind)}
                                  title="Удалить файл"
                                  className="p-0.5 text-gray-400 hover:text-red-600 transition-colors"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  ))}

                {docPhotos.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-gray-500">Документация (фото)</p>
                    <div className="flex flex-wrap gap-2">
                      {docPhotos.map((url, i) => (
                        <div key={url + i} className="relative group">
                          <CachedImg
                            src={url}
                            alt={getFileDisplayName(url, line.file_names, `Документация фото ${i + 1}`)}
                            loading="lazy"
                            decoding="async"
                            className="h-24 w-24 object-cover rounded-lg cursor-pointer hover:opacity-85 border border-gray-200"
                            onClick={() => setViewImage(url)}
                          />
                          {canModify && (
                            <button
                              type="button"
                              onClick={() => handleRemoveDocPhoto(url)}
                              title="Удалить фото"
                              className="absolute -top-1.5 -right-1.5 p-1 bg-red-500 text-white rounded-full sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Фото настроек панели — только отображение */}
        {panelPhotos.length > 0 && (
          <div className="mt-4 pt-4 border-t border-gray-100">
            <h3 className="text-sm font-medium text-gray-500 mb-2">Фото настроек панели</h3>
            <div className="flex flex-wrap gap-2">
              {visiblePanelPhotos.map((url, i) => (
                <CachedImg
                  key={i}
                  src={url}
                  alt={`Фото панели ${i + 1}`}
                  loading="lazy"
                  decoding="async"
                  className="h-24 w-24 object-cover rounded-lg cursor-pointer hover:opacity-80"
                  onClick={() => setViewImage(url)}
                />
              ))}
            </div>
            {panelPhotos.length > 3 && (
              <button
                onClick={() => setShowAllPanelPhotos(!showAllPanelPhotos)}
                className="mt-2 flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800"
              >
                {showAllPanelPhotos ? (
                  <>
                    <ChevronUp className="w-4 h-4" />
                    Свернуть
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-4 h-4" />
                    Показать ещё ({panelPhotos.length - 3})
                  </>
                )}
              </button>
            )}
          </div>
        )}

        {/* Учётные данные — только отображение */}
        {line.credentials_enabled && credentials.length > 0 && (
          <div className="mt-4 pt-4 border-t border-gray-100">
            <h3 className="text-sm font-medium text-gray-500 mb-2">Учётные данные</h3>
            <div className="space-y-2">
              {credentials.map((cred, i) => (
                <div key={i} className="p-3 bg-gray-50 rounded-lg">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm">
                    <div>
                      <span className="text-gray-500">Имя:</span>{' '}
                      <span className="font-medium">{cred.name || '—'}</span>
                    </div>
                    <div>
                      <span className="text-gray-500">Логин:</span>{' '}
                      <span className="font-medium">{cred.login || '—'}</span>
                    </div>
                    <div>
                      <span className="text-gray-500">Пароль:</span>{' '}
                      <span className="font-medium">{cred.password || '—'}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Образ(ы) запчастей этой линии */}
        {lineImages.length > 0 && (
          <div className="mt-4 pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setShowImagesList((prev) => !prev)}
              className="flex items-center justify-between w-full text-left py-1 text-sm font-medium text-indigo-700 hover:text-indigo-900"
            >
              <span className="flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-indigo-600" />
                <span>Образ(ы) ({lineImages.length})</span>
              </span>
              {showImagesList ? (
                <ChevronUp className="w-4 h-4 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0" />
              )}
            </button>
            {showImagesList && (
              <div className="mt-2.5 space-y-2">
                {lineImages.map((item) => {
                  const isHttp = /^https?:\/\//i.test(item.path.trim())
                  return (
                    <div
                      key={item.key}
                      className="p-3 bg-indigo-50/50 border border-indigo-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <Link
                            to={`/part/${item.partId}`}
                            className="font-semibold text-blue-700 hover:underline"
                          >
                            {item.partName}
                            {item.partModel ? ` (${item.partModel})` : ''}
                          </Link>
                          {item.imageName && (
                            <span className="px-1.5 py-0.5 bg-indigo-100 text-indigo-800 rounded">
                              {item.imageName}
                            </span>
                          )}
                          {item.createdAt && (
                            <span className="text-gray-500">от {formatDate(item.createdAt)}</span>
                          )}
                        </div>
                        <div className="text-xs font-mono text-gray-800 break-all bg-white px-2 py-1 rounded border border-indigo-100">
                          {item.path}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                        <button
                          type="button"
                          onClick={() => handleCopyPath(item.key, item.path)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-gray-300 bg-white rounded-md hover:bg-gray-100 text-xs font-medium text-gray-700"
                        >
                          {copiedKey === item.key ? (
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
                            href={item.path}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 border border-gray-300 bg-white rounded-md hover:bg-gray-100 text-blue-600"
                            title="Открыть"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        <AuditBlock
          createdBy={line.created_by}
          createdAt={line.created_at}
          createdByUser={line.created_by_user}
          updatedBy={line.updated_by}
          updatedAt={line.updated_at}
          updatedByUser={line.updated_by_user}
        />
      </div>

      {viewImage && (
        <ImageViewer src={viewImage} onClose={() => setViewImage(null)} />
      )}
    </>
  )
}
