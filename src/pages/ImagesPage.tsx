import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useAllImagesParts } from '@/hooks/useParts'
import { Breadcrumb } from '@/components/Breadcrumb'
import { formatDate } from '@/lib/utils'
import { groupImagePartsByLocation } from '@/lib/imagesGrouping'
import {
  HardDrive,
  Search,
  Copy,
  Check,
  ExternalLink,
  Factory,
  FolderOpen,
  Layers,
  ChevronDown,
  ChevronRight,
} from 'lucide-react'

function toggleSetKey(set: Set<string>, key: string): Set<string> {
  const next = new Set(set)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  return next
}

export function ImagesPage() {
  const { data: imageParts = [], isLoading } = useAllImagesParts()
  const [search, setSearch] = useState('')
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [expandedWorkshops, setExpandedWorkshops] = useState<Set<string>>(() => new Set())
  const [expandedSections, setExpandedSections] = useState<Set<string>>(() => new Set())
  const [expandedLines, setExpandedLines] = useState<Set<string>>(() => new Set())

  const groupedWorkshops = useMemo(
    () => groupImagePartsByLocation(imageParts, search),
    [imageParts, search]
  )

  const totalImagesCount = groupedWorkshops.reduce((sum, ws) => sum + ws.totalCount, 0)
  const isSearchActive = search.trim().length > 0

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
            Полный реестр образов и резервных копий по цехам, участкам и линиям
          </p>
        </div>

        <div className="relative sm:w-72">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по цеху, участку, линии, пути..."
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
        <div className="space-y-3">
          {groupedWorkshops.map((ws) => {
            const wsExpanded = isSearchActive || expandedWorkshops.has(ws.workshopId)
            return (
              <div key={ws.workshopId} className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <div className="px-4 py-3 bg-gray-50 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setExpandedWorkshops((prev) => toggleSetKey(prev, ws.workshopId))}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left"
                  >
                    {wsExpanded ? (
                      <ChevronDown className="w-4 h-4 text-gray-500 shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-gray-500 shrink-0" />
                    )}
                    <Factory className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="font-semibold text-gray-900 truncate">{ws.workshopName}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-medium shrink-0">
                      {ws.totalCount}
                    </span>
                  </button>
                  <Link
                    to={`/workshop/${ws.workshopId}`}
                    className="text-xs text-blue-600 hover:underline shrink-0"
                  >
                    Открыть цех
                  </Link>
                </div>

                {wsExpanded && (
                  <div className="border-t border-gray-200 divide-y divide-gray-100">
                    {ws.sections.map((sec) => {
                      const secExpanded = isSearchActive || expandedSections.has(sec.sectionKey)
                      return (
                        <div key={sec.sectionKey} className="bg-white">
                          <div className="px-4 py-2.5 pl-7 bg-gray-50/50 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedSections((prev) => toggleSetKey(prev, sec.sectionKey))
                              }
                              className="flex items-center gap-2 min-w-0 flex-1 text-left"
                            >
                              {secExpanded ? (
                                <ChevronDown className="w-4 h-4 text-gray-500 shrink-0" />
                              ) : (
                                <ChevronRight className="w-4 h-4 text-gray-500 shrink-0" />
                              )}
                              <FolderOpen className="w-4 h-4 text-amber-600 shrink-0" />
                              <span
                                className={`text-sm font-medium truncate ${
                                  sec.isNoSection ? 'text-gray-600 italic' : 'text-gray-800'
                                }`}
                              >
                                {sec.sectionName}
                              </span>
                              <span className="text-xs px-2 py-0.5 rounded-full bg-gray-200 text-gray-700 font-medium shrink-0">
                                {sec.totalCount}
                              </span>
                            </button>
                            {sec.sectionId && (
                              <Link
                                to={`/section/${sec.sectionId}`}
                                className="text-xs text-blue-600 hover:underline shrink-0"
                              >
                                Открыть участок
                              </Link>
                            )}
                          </div>

                          {secExpanded && (
                            <div className="border-t border-gray-100 divide-y divide-gray-100">
                              {sec.lines.map((line) => {
                                const lineKey = `${sec.sectionKey}::${line.lineId}`
                                const lineExpanded = isSearchActive || expandedLines.has(lineKey)
                                return (
                                  <div key={lineKey}>
                                    <div className="px-4 py-2.5 pl-11 flex items-center justify-between gap-2 hover:bg-gray-50/60">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExpandedLines((prev) => toggleSetKey(prev, lineKey))
                                        }
                                        className="flex items-center gap-2 min-w-0 flex-1 text-left"
                                      >
                                        {lineExpanded ? (
                                          <ChevronDown className="w-4 h-4 text-gray-500 shrink-0" />
                                        ) : (
                                          <ChevronRight className="w-4 h-4 text-gray-500 shrink-0" />
                                        )}
                                        <Layers className="w-4 h-4 text-indigo-600 shrink-0" />
                                        <span className="text-sm font-semibold text-gray-800 truncate">
                                          {line.lineName}
                                        </span>
                                        <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-medium shrink-0">
                                          {line.totalCount}
                                        </span>
                                      </button>
                                      <Link
                                        to={`/line/${line.lineId}`}
                                        className="text-xs text-blue-600 hover:underline shrink-0"
                                      >
                                        Открыть линию
                                      </Link>
                                    </div>

                                    {lineExpanded && (
                                      <div className="px-4 pb-3 pl-14 space-y-2">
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
                                    )}
                                  </div>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
