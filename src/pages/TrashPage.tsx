import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import {
  useTrashItems,
  useRestoreTrashItem,
  useHardDeleteTrashItem,
  getDaysLeftInTrash,
  formatTrashEntityLabel,
} from '@/hooks/useTrash'
import { Breadcrumb } from '@/components/Breadcrumb'
import { formatDateTime } from '@/lib/utils'
import { Trash2, RotateCcw, Search, Clock, RefreshCw } from 'lucide-react'
import type { TrashEntityType } from '@/types'

const TYPE_FILTERS: Array<{ value: 'all' | TrashEntityType; label: string }> = [
  { value: 'all', label: 'Все' },
  { value: 'part', label: 'Запчасти' },
  { value: 'line', label: 'Линии' },
  { value: 'section', label: 'Участки' },
  { value: 'workshop', label: 'Цеха' },
  { value: 'fault', label: 'Неисправности' },
]

function entityBadgeClass(type: TrashEntityType): string {
  switch (type) {
    case 'workshop':
      return 'bg-purple-100 text-purple-800'
    case 'section':
      return 'bg-indigo-100 text-indigo-800'
    case 'line':
      return 'bg-blue-100 text-blue-800'
    case 'part':
      return 'bg-teal-100 text-teal-800'
    case 'fault':
      return 'bg-amber-100 text-amber-800'
  }
}

export function TrashPage() {
  const { isAdmin, loading: authLoading } = useAuth()
  const [typeFilter, setTypeFilter] = useState<'all' | TrashEntityType>('all')
  const [search, setSearch] = useState('')
  const [actionError, setActionError] = useState('')

  const { data: items = [], isLoading, error, refetch, isFetching } = useTrashItems(isAdmin)
  const restoreMutation = useRestoreTrashItem()
  const hardDeleteMutation = useHardDeleteTrashItem()

  if (authLoading) return <p className="text-gray-500 py-8 text-center">Загрузка...</p>
  if (!isAdmin) return <Navigate to="/" replace />

  const query = search.trim().toLowerCase()
  const filtered = items.filter((item) => {
    if (typeFilter !== 'all' && item.entity_type !== typeFilter) return false
    if (!query) return true
    return (
      item.title.toLowerCase().includes(query) ||
      (item.subtitle ?? '').toLowerCase().includes(query) ||
      item.location_path.toLowerCase().includes(query)
    )
  })

  const handleRestore = (entityType: TrashEntityType, itemId: string, title: string) => {
    setActionError('')
    restoreMutation.mutate(
      { entityType, itemId },
      {
        onError: (err) => setActionError(`Не удалось восстановить «${title}»: ${err.message}`),
      }
    )
  }

  const handleHardDelete = (entityType: TrashEntityType, itemId: string, title: string) => {
    setActionError('')
    if (
      !confirm(
        `Удалить навсегда ${formatTrashEntityLabel(entityType).toLowerCase()} «${title}»? Это действие необратимо, прикреплённые файлы также будут удалены.`
      )
    ) {
      return
    }
    hardDeleteMutation.mutate(
      { entityType, itemId },
      {
        onError: (err) => setActionError(err.message),
      }
    )
  }

  return (
    <div>
      <Breadcrumb items={[{ label: 'Корзина', path: '/trash' }]} />
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-xl md:text-2xl font-bold flex items-center gap-2">
            <Trash2 className="w-6 h-6 text-red-500" />
            Корзина
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            Удалённые карточки хранятся 30 дней, после чего удаляются автоматически.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="flex items-center gap-1.5 px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
          Обновить
        </button>
      </div>

      {(error || actionError) && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          {actionError || (error instanceof Error ? error.message : String(error))}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap gap-1.5">
          {TYPE_FILTERS.map((f) => {
            const count =
              f.value === 'all'
                ? items.length
                : items.filter((item) => item.entity_type === f.value).length
            return (
              <button
                key={f.value}
                type="button"
                onClick={() => setTypeFilter(f.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  typeFilter === f.value
                    ? 'bg-blue-50 border-blue-300 text-blue-700'
                    : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                }`}
              >
                {f.label} ({count})
              </button>
            )
          })}
        </div>

        <div className="relative sm:w-64">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск в корзине..."
            className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {isLoading ? (
        <p className="text-gray-500 py-10 text-center">Загрузка корзины...</p>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-10 text-center">
          <Trash2 className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500">
            {items.length === 0 ? 'Корзина пуста' : 'Ничего не найдено по фильтру'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const daysLeft = getDaysLeftInTrash(item.expires_at)
            const busy = restoreMutation.isPending || hardDeleteMutation.isPending
            return (
              <div
                key={`${item.entity_type}-${item.id}`}
                className="bg-white border border-gray-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span
                      className={`px-2 py-0.5 text-xs font-semibold rounded-full ${entityBadgeClass(item.entity_type)}`}
                    >
                      {formatTrashEntityLabel(item.entity_type)}
                    </span>
                    <span className="font-semibold text-gray-900 truncate">{item.title}</span>
                    {item.subtitle && (
                      <span className="text-xs text-gray-500 truncate">({item.subtitle})</span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 mb-1.5">{item.location_path}</p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-400">
                    <span>Удалено: {formatDateTime(item.deleted_at)}</span>
                    {item.deleted_by_name && <span>Удалил: {item.deleted_by_name}</span>}
                    <span
                      className={`inline-flex items-center gap-1 font-medium ${
                        daysLeft <= 3 ? 'text-red-600' : 'text-amber-600'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      Осталось {daysLeft} дн.
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleRestore(item.entity_type, item.id, item.title)}
                    className="flex items-center gap-1.5 px-3 py-2 bg-green-50 text-green-700 border border-green-200 rounded-lg hover:bg-green-100 text-xs font-medium disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Восстановить
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleHardDelete(item.entity_type, item.id, item.title)}
                    className="flex items-center gap-1.5 px-3 py-2 bg-red-50 text-red-700 border border-red-200 rounded-lg hover:bg-red-100 text-xs font-medium disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Удалить навсегда
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
