import { useState, useMemo, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { useUpsParts } from '@/hooks/useParts'
import { useBatteryThresholds, useUpdateBatteryThresholds } from '@/hooks/useBatterySettings'
import {
  DEFAULT_BATTERY_THRESHOLDS,
  aggregateBatteryGroups,
  formatBatteryPlacement,
  validateBatteryThresholds,
  type BatteryCategoryFilter,
  type BatteryStatus,
} from '@/lib/batteries'
import { formatDate } from '@/lib/utils'
import { Breadcrumb } from '@/components/Breadcrumb'
import {
  BatteryCharging,
  ChevronDown,
  ChevronRight,
  SlidersHorizontal,
  Search,
  Check,
} from 'lucide-react'

type FilterStatus = 'all' | 'good' | 'bad' | 'critical'

const STATUS_BADGE: Record<BatteryStatus, { label: string; className: string }> = {
  good: { label: 'Хороший', className: 'bg-green-100 text-green-800' },
  bad: { label: 'Плохой', className: 'bg-amber-100 text-amber-800' },
  critical: { label: 'Критический', className: 'bg-red-100 text-red-800' },
  unknown: { label: 'Нет замера', className: 'bg-gray-100 text-gray-600' },
}

export function BatteriesPage() {
  const { isAdmin } = useAuth()
  const { data: upsParts = [], isLoading, error } = useUpsParts()
  const { data: thresholds = DEFAULT_BATTERY_THRESHOLDS } = useBatteryThresholds()
  const updateThresholds = useUpdateBatteryThresholds()

  const [categoryFilter, setCategoryFilter] = useState<BatteryCategoryFilter>('all')
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('all')
  const [search, setSearch] = useState('')
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({})

  const [showSettings, setShowSettings] = useState(false)
  const [goodMinInput, setGoodMinInput] = useState(String(thresholds.good_min))
  const [badMinInput, setBadMinInput] = useState(String(thresholds.bad_min))
  const [settingsError, setSettingsError] = useState('')
  const [settingsSaved, setSettingsSaved] = useState(false)

  useEffect(() => {
    setGoodMinInput(String(thresholds.good_min))
    setBadMinInput(String(thresholds.bad_min))
  }, [thresholds.good_min, thresholds.bad_min])

  const categoryCounts = useMemo(() => {
    let ups = 0
    let battery = 0
    for (const p of upsParts) {
      if (p.is_ups) ups += 1
      else if (p.is_battery) battery += 1
    }
    return { all: ups + battery, ups, battery }
  }, [upsParts])

  const { groups, totals } = useMemo(
    () => aggregateBatteryGroups(upsParts, thresholds, categoryFilter),
    [upsParts, thresholds, categoryFilter]
  )

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase()
    return groups
      .map((group) => {
        const items = group.items.filter((item) => {
          if (statusFilter !== 'all' && item.status !== statusFilter) return false
          if (!q) return true
          return (
            group.batteryModel.toLowerCase().includes(q) ||
            group.batterySize.toLowerCase().includes(q) ||
            item.partName.toLowerCase().includes(q) ||
            (item.partModel?.toLowerCase().includes(q) ?? false) ||
            item.workshopName.toLowerCase().includes(q) ||
            item.lineName.toLowerCase().includes(q)
          )
        })
        return {
          ...group,
          filteredItems: items,
        }
      })
      .filter((group) => {
        if (statusFilter !== 'all' && group[statusFilter] === 0) return false
        if (q && group.filteredItems.length === 0) return false
        return true
      })
  }, [groups, statusFilter, search])

  const toggleGroup = (key: string) => {
    setExpandedKeys((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const handleSaveThresholds = (e: React.FormEvent) => {
    e.preventDefault()
    setSettingsError('')
    setSettingsSaved(false)

    const next = {
      good_min: Number(goodMinInput),
      bad_min: Number(badMinInput),
    }
    const validationErr = validateBatteryThresholds(next)
    if (validationErr) {
      setSettingsError(validationErr)
      return
    }

    updateThresholds.mutate(next, {
      onSuccess: () => {
        setSettingsSaved(true)
        setTimeout(() => setSettingsSaved(false), 2500)
      },
      onError: (err) => setSettingsError(err.message),
    })
  }

  return (
    <div>
      <Breadcrumb items={[{ label: 'Аккумуляторы', path: '/batteries' }]} />

      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 bg-blue-100 rounded-lg flex items-center justify-center shrink-0">
            <BatteryCharging className="w-5 h-5 text-blue-700" />
          </div>
          <div>
            <h2 className="text-xl md:text-2xl font-bold">Аккумуляторы</h2>
            <p className="text-xs text-gray-500">
              Сводка по элементам питания ({totals.deviceCount} устр.)
            </p>
          </div>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm font-medium"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Диапазоны ёмкости</span>
          </button>
        )}
      </div>

      {isAdmin && showSettings && (
        <form
          onSubmit={handleSaveThresholds}
          className="bg-white border border-purple-200 rounded-xl p-4 md:p-5 mb-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-900">
              Настройка диапазонов остаточной ёмкости (%)
            </h3>
            {settingsSaved && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-green-700 bg-green-50 px-2.5 py-1 rounded-full">
                <Check className="w-3.5 h-3.5" />
                Сохранено
              </span>
            )}
          </div>

          {settingsError && (
            <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              {settingsError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Хорошие (от % до 100%)
              </label>
              <input
                type="number"
                min={2}
                max={100}
                step="1"
                value={goodMinInput}
                onChange={(e) => setGoodMinInput(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Плохие (от % до {goodMinInput || '—'}%)
              </label>
              <input
                type="number"
                min={1}
                max={99}
                step="1"
                value={badMinInput}
                onChange={(e) => setBadMinInput(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="px-2 py-1 rounded-full bg-green-100 text-green-800">
                Хорошие: 100–{goodMinInput || '?'}%
              </span>
              <span className="px-2 py-1 rounded-full bg-amber-100 text-amber-800">
                Плохие: {goodMinInput || '?'}–{badMinInput || '?'}%
              </span>
              <span className="px-2 py-1 rounded-full bg-red-100 text-red-800">
                Критические: {badMinInput || '?'}–0%
              </span>
            </div>
            <button
              type="submit"
              disabled={updateThresholds.isPending}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 text-sm font-medium"
            >
              {updateThresholds.isPending ? 'Сохранение...' : 'Сохранить диапазоны'}
            </button>
          </div>
        </form>
      )}

      {/* Переключатель Все / UPS / Батарейки */}
      <div className="flex flex-wrap gap-2 mb-4">
        {(
          [
            { key: 'all', label: `Все (${categoryCounts.all})` },
            { key: 'ups', label: `UPS (${categoryCounts.ups})` },
            { key: 'battery', label: `Батарейки (${categoryCounts.battery})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setCategoryFilter(tab.key)}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
              categoryFilter === tab.key
                ? 'bg-blue-600 border-blue-600 text-white'
                : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Сводные карточки */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`text-left p-4 rounded-xl border transition-all ${
            statusFilter === 'all'
              ? 'bg-blue-50 border-blue-400 shadow-sm'
              : 'bg-white border-gray-200 hover:bg-gray-50'
          }`}
        >
          <p className="text-xs font-medium text-gray-500">Всего АКБ</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{totals.total}</p>
          <p className="text-xs text-gray-400 mt-1">
            {totals.unknown > 0 ? `Без замера: ${totals.unknown}` : 'Все категории'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'good' ? 'all' : 'good')}
          className={`text-left p-4 rounded-xl border transition-all ${
            statusFilter === 'good'
              ? 'bg-green-50 border-green-400 shadow-sm'
              : 'bg-white border-gray-200 hover:bg-green-50/40'
          }`}
        >
          <p className="text-xs font-medium text-green-700">Хорошие</p>
          <p className="text-2xl font-bold text-green-700 mt-1">{totals.good}</p>
          <p className="text-xs text-green-600/80 mt-1">100–{thresholds.good_min}%</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'bad' ? 'all' : 'bad')}
          className={`text-left p-4 rounded-xl border transition-all ${
            statusFilter === 'bad'
              ? 'bg-amber-50 border-amber-400 shadow-sm'
              : 'bg-white border-gray-200 hover:bg-amber-50/40'
          }`}
        >
          <p className="text-xs font-medium text-amber-700">Плохие</p>
          <p className="text-2xl font-bold text-amber-700 mt-1">{totals.bad}</p>
          <p className="text-xs text-amber-600/80 mt-1">
            {thresholds.good_min}–{thresholds.bad_min}%
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'critical' ? 'all' : 'critical')}
          className={`text-left p-4 rounded-xl border transition-all ${
            statusFilter === 'critical'
              ? 'bg-red-50 border-red-400 shadow-sm'
              : 'bg-white border-gray-200 hover:bg-red-50/40'
          }`}
        >
          <p className="text-xs font-medium text-red-700">Критические</p>
          <p className="text-2xl font-bold text-red-700 mt-1">{totals.critical}</p>
          <p className="text-xs text-red-600/80 mt-1">{thresholds.bad_min}–0%</p>
        </button>
      </div>

      {/* Поиск */}
      <div className="relative mb-4">
        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Фильтр по размеру, модели АКБ, названию UPS, цеху или линии..."
          className="w-full pl-9 pr-3 py-2.5 bg-white border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          {(error as Error).message}
        </div>
      )}

      {isLoading ? (
        <p className="text-gray-500 py-10 text-center">Загрузка...</p>
      ) : filteredGroups.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-10 text-center text-gray-500">
          <BatteryCharging className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p>Нет данных по аккумуляторам UPS</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredGroups.map((group) => {
            const isExpanded = Boolean(expandedKeys[group.key])
            return (
              <div
                key={group.key}
                className="bg-white border border-gray-200 rounded-xl overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleGroup(group.key)}
                  className="w-full px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-gray-50 text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                        <span className="font-semibold text-gray-900 text-sm md:text-base">
                          {group.batterySize === 'Не указан' ? 'Без размера' : `${group.batterySize} мм`}
                        </span>
                        <span className="text-sm text-blue-700 font-medium">
                          {group.batteryModel}
                        </span>
                      </div>
                      <p className="text-xs text-gray-400 mt-0.5">
                        Всего элементов: {group.total}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-green-100 text-green-800">
                      Хорошие: {group.good}
                    </span>
                    <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-amber-100 text-amber-800">
                      Плохие: {group.bad}
                    </span>
                    <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-red-100 text-red-800">
                      Критические: {group.critical}
                    </span>
                  </div>
                </button>

                {isExpanded && (
                  <div className="border-t border-gray-100 divide-y divide-gray-100 bg-gray-50/50">
                    {group.filteredItems.map((item) => {
                      const meta = STATUS_BADGE[item.status]
                      return (
                        <div
                          key={`${item.partId}-${item.slotIndex}`}
                          className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <Link
                                to={`/part/${item.partId}`}
                                className="font-medium text-blue-600 hover:text-blue-800 hover:underline"
                              >
                                {item.partName}
                                {item.partModel ? ` (${item.partModel})` : ''}
                              </Link>
                              <span
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                                  item.sourceKind === 'ups'
                                    ? 'bg-blue-100 text-blue-800'
                                    : 'bg-teal-100 text-teal-800'
                                }`}
                              >
                                {item.sourceKind === 'ups' ? 'UPS' : 'Батарейка'}
                              </span>
                              <span className="text-xs font-medium px-2 py-0.5 bg-gray-200/70 text-gray-700 rounded">
                                {item.slotLabel}
                              </span>
                              {item.batteryPlacement && (
                                <span className="text-xs px-2 py-0.5 bg-blue-50 text-blue-700 rounded">
                                  {formatBatteryPlacement(item.batteryPlacement)}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-gray-500 mt-0.5">
                              {item.workshopName} → {item.lineName}
                              {item.replacedAt &&
                                ` • Заменён: ${formatDate(item.replacedAt)}${
                                  item.replacedBy ? ` (${item.replacedBy})` : ''
                                }`}
                            </p>
                          </div>

                          <div className="flex items-center gap-3 shrink-0 text-xs sm:text-sm">
                            <span className="text-gray-700">
                              {item.voltage !== null ? `${item.voltage} В` : '— В'}
                            </span>
                            <span className="font-semibold text-gray-900">
                              {item.residualCapacity !== null ? `${item.residualCapacity}%` : '— %'}
                            </span>
                            <span className={`px-2 py-0.5 text-xs rounded-full font-medium ${meta.className}`}>
                              {meta.label}
                            </span>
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
}
