import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useAllImagesParts, type ImagePartWithLocation } from '@/hooks/useParts'
import { Breadcrumb } from '@/components/Breadcrumb'
import { formatDate } from '@/lib/utils'
import { HardDrive, Search, Copy, Check, ExternalLink, Factory } from 'lucide-react'

interface GroupedLine {
  lineId: string
  lineName: string
  sectionName?: string
  items: Array<{
    part: ImagePartWithLocation
    imageName?: string | null
    path: string
    createdAt: string | null
  }>
}

interface GroupedWorkshop {
  workshopId: string
  workshopName: string
  lines: GroupedLine[]
}

export function ImagesPage() {
  const { data: imageParts = [], isLoading } = useAllImagesParts()
  const [search, setSearch] = useState('')
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const groupedWorkshops = useMemo(() => {
    const q = search.trim().toLowerCase()
    const wsMap = new Map<string, GroupedWorkshop>()

    for (const part of imageParts) {
      const images = (part.images ?? []).filter((img) => img.path && img.path.trim() !== '')
      if (images.length === 0) continue

      for (const img of images) {
        if (q) {
          const hay = [
            part.workshop_name ?? '',
            part.section_name ?? '',
            part.line_name ?? '',
            part.name,
            part.model ?? '',
            img.name ?? '',
            img.path,
          ]
            .join(' ')
            .toLowerCase()
          if (!hay.includes(q)) continue
        }

        const wsId = part.workshop_id
        let wsGroup = wsMap.get(wsId)
        if (!wsGroup) {
          wsGroup = {
            workshopId: wsId,
            workshopName: part.workshop_name || 'Цех',
            lines: [],
          }
          wsMap.set(wsId, wsGroup)
        }

        let lineGroup = wsGroup.lines.find((l) => l.lineId === part.line_id)
        if (!lineGroup) {
          lineGroup = {
            lineId: part.line_id,
            lineName: part.line_name || 'Линия',
            sectionName: part.section_name,
            items: [],
          }
          wsGroup.lines.push(lineGroup)
        }

        lineGroup.items.push({
          part,
          imageName: img.name,
          path: img.path,
          createdAt: img.created_at,
        })
      }
    }

    const result = Array.from(wsMap.values())
    result.sort((a, b) => a.workshopName.localeCompare(b.workshopName, 'ru'))
    result.forEach((ws) => {
      ws.lines.sort((a, b) => a.lineName.localeCompare(b.lineName, 'ru'))
    })
    return result
  }, [imageParts, search])

  const totalImagesCount = groupedWorkshops.reduce(
    (sum, ws) => sum + ws.lines.reduce((lSum, ln) => lSum + ln.items.length, 0),
    0
  )

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000)
    } catch {
      // clipboard unavailable
    }
  }

  return (
    <div>
      <Breadcrumb items={[{ label: 'Образы', path: '/images' }]} />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-xl md:text-2xl font-bold flex items-center gap-2">
            <HardDrive className="w-6 h-6 text-indigo-600" />
            Образы ({totalImagesCount})
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            Полный реестр образов и резервных копий с разбивкой по цехам и линиям
          </p>
        </div>

        <div className="relative sm:w-72">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по цеху, линии, пути..."
            className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {isLoading ? (
        <p className="text-gray-500 py-10 text-center">Загрузка...</p>
      ) : groupedWorkshops.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-10 text-center">
          <HardDrive className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500">
            {search.trim() ? 'Образы по запросу не найдены' : 'Пока нет добавленных образов'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {groupedWorkshops.map((ws) => (
            <div key={ws.workshopId} className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex items-center gap-2">
                <Factory className="w-4 h-4 text-blue-600 shrink-0" />
                <Link
                  to={`/workshop/${ws.workshopId}`}
                  className="font-semibold text-gray-900 hover:text-blue-600"
                >
                  {ws.workshopName}
                </Link>
              </div>

              <div className="divide-y divide-gray-100">
                {ws.lines.map((line) => (
                  <div key={line.lineId} className="p-4">
                    <div className="flex flex-wrap items-center gap-2 mb-2.5">
                      {line.sectionName && (
                        <span className="text-xs px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded-full">
                          {line.sectionName}
                        </span>
                      )}
                      <Link
                        to={`/line/${line.lineId}`}
                        className="text-sm font-semibold text-blue-700 hover:underline"
                      >
                        {line.lineName}
                      </Link>
                      <span className="text-xs text-gray-400">({line.items.length})</span>
                    </div>

                    <div className="space-y-2">
                      {line.items.map((item, idx) => {
                        const rowKey = `${item.part.id}-${idx}`
                        const isHttp = /^https?:\/\//i.test(item.path.trim())
                        return (
                          <div
                            key={rowKey}
                            className="p-3 bg-gray-50 border border-gray-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          >
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <Link
                                  to={`/part/${item.part.id}`}
                                  className="text-sm font-medium text-gray-900 hover:text-blue-600"
                                >
                                  {item.part.name}
                                  {item.part.model ? ` (${item.part.model})` : ''}
                                </Link>
                                {item.imageName && (
                                  <span className="text-xs px-2 py-0.5 bg-indigo-100 text-indigo-800 rounded">
                                    {item.imageName}
                                  </span>
                                )}
                                {item.createdAt && (
                                  <span className="text-xs text-gray-500">
                                    от {formatDate(item.createdAt)}
                                  </span>
                                )}
                              </div>
                              <div className="text-xs font-mono text-gray-700 break-all bg-white px-2.5 py-1.5 rounded border border-gray-200">
                                {item.path}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                              <button
                                type="button"
                                onClick={() => handleCopy(rowKey, item.path)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-gray-300 bg-white rounded-lg hover:bg-gray-100 text-xs font-medium text-gray-700"
                              >
                                {copiedKey === rowKey ? (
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
                                  className="p-1.5 border border-gray-300 bg-white rounded-lg hover:bg-gray-100 text-blue-600"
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
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
