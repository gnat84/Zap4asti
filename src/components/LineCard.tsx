import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ImageViewer } from './ImageViewer'
import { CachedImg } from './CachedImg'
import { AuditBlock } from './AuditBlock'
import { useBackButtonHandler } from '@/hooks/useBackButton'
import { resolvePhotoUrls, resolveFileUrls, resolvePanelPhotoUrls, formatDate } from '@/lib/utils'
import { FileText, ChevronDown, ChevronUp, HardDrive, Copy, Check, ExternalLink } from 'lucide-react'
import type { Line, Part } from '@/types'

interface LineCardProps {
  line: Line
  parts?: Part[]
}

export function LineCard({ line, parts = [] }: LineCardProps) {
  const [viewImage, setViewImage] = useState<string | null>(null)
  const [showAllPanelPhotos, setShowAllPanelPhotos] = useState(false)
  const [showImagesList, setShowImagesList] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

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
  const files = resolveFileUrls(line)
  const panelPhotos = resolvePanelPhotoUrls(line)
  const credentials = line.credentials || []
  const visiblePanelPhotos = showAllPanelPhotos ? panelPhotos : panelPhotos.slice(0, 3)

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

        {files.length > 0 && (
          <div className="mt-4 pt-4 border-t border-gray-100">
            <h3 className="text-sm font-medium text-gray-500 mb-2">Электрическая схема</h3>
            <div className="flex flex-wrap gap-2">
              {files.map((url, i) => {
                const name = url.split('/').pop() || `Файл ${i + 1}`
                return (
                  <a
                    key={i}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 px-3 py-2 text-sm bg-gray-50 text-gray-700 rounded-lg hover:bg-gray-100"
                  >
                    <FileText className="w-4 h-4 text-gray-400" />
                    {name}
                  </a>
                )
              })}
            </div>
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
