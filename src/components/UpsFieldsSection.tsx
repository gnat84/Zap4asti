import { AutocompleteInput } from './AutocompleteInput'
import { BATTERY_PLACEMENT_LABELS, classifyBatteryCapacity, type BatteryStatus } from '@/lib/batteries'
import type { BatteryMeasurement, BatteryPlacement, BatteryReplacement, BatteryThresholds } from '@/types'
import { Battery, BatteryCharging, CalendarCheck } from 'lucide-react'

interface UpsFieldsSectionProps {
  mode: 'ups' | 'battery'
  batteryPlacement: BatteryPlacement
  onBatteryPlacementChange: (v: BatteryPlacement) => void
  batteryModel: string
  onBatteryModelChange: (v: string) => void
  batterySize: string
  onBatterySizeChange: (v: string) => void
  batteryCountStr: string
  onBatteryCountChange: (v: string) => void
  replacements: BatteryReplacement[]
  onReplacementsChange: (next: BatteryReplacement[]) => void
  measurements: BatteryMeasurement[]
  onMeasurementsChange: (next: BatteryMeasurement[]) => void
  currentUserDisplay: string
  thresholds: BatteryThresholds
}

const STATUS_BADGE: Record<BatteryStatus, { label: string; className: string } | null> = {
  good: { label: 'Хороший', className: 'bg-green-100 text-green-800' },
  bad: { label: 'Плохой', className: 'bg-amber-100 text-amber-800' },
  critical: { label: 'Критический', className: 'bg-red-100 text-red-800' },
  unknown: null,
}

function getTodayIsoDate(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function UpsFieldsSection({
  mode,
  batteryPlacement,
  onBatteryPlacementChange,
  batteryModel,
  onBatteryModelChange,
  batterySize,
  onBatterySizeChange,
  batteryCountStr,
  onBatteryCountChange,
  replacements,
  onReplacementsChange,
  measurements,
  onMeasurementsChange,
  currentUserDisplay,
  thresholds,
}: UpsFieldsSectionProps) {
  const slotCount = replacements.length

  const updateReplacement = (index: number, patch: Partial<BatteryReplacement>) => {
    onReplacementsChange(
      replacements.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    )
  }

  const updateMeasurement = (index: number, patch: Partial<BatteryMeasurement>) => {
    onMeasurementsChange(
      measurements.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    )
  }

  const handleMarkAllReplacedToday = () => {
    const today = getTodayIsoDate()
    onReplacementsChange(
      replacements.map((item) => ({
        ...item,
        replaced_at: today,
        replaced_by: currentUserDisplay || item.replaced_by || null,
      }))
    )
  }

  const handleMarkSlotToday = (index: number) => {
    const today = getTodayIsoDate()
    updateReplacement(index, {
      replaced_at: today,
      replaced_by: currentUserDisplay || replacements[index]?.replaced_by || null,
    })
  }

  const isUps = mode === 'ups'

  return (
    <div
      className={`border rounded-xl p-4 space-y-4 ${
        isUps ? 'bg-blue-50/50 border-blue-200' : 'bg-teal-50/50 border-teal-200'
      }`}
    >
      <div
        className={`flex items-center gap-2 font-semibold text-sm ${
          isUps ? 'text-blue-800' : 'text-teal-800'
        }`}
      >
        {isUps ? <BatteryCharging className="w-4 h-4" /> : <Battery className="w-4 h-4" />}
        <span>
          {isUps ? 'Параметры UPS и элементов питания' : 'Параметры батарейки'}
        </span>
      </div>

      {isUps && (
        <div className="space-y-2 bg-white border border-blue-100 rounded-lg p-3">
          <span className="block text-xs font-medium text-gray-500">Размещение элементов питания</span>
          <div className="space-y-1.5">
            {(['internal', 'external_block'] as const).map((option) => (
              <label key={option} className="flex items-center gap-2.5 cursor-pointer text-sm text-gray-800">
                <input
                  type="radio"
                  name="batteryPlacement"
                  value={option}
                  checked={batteryPlacement === option}
                  onChange={() => onBatteryPlacementChange(option)}
                  className="w-4 h-4 accent-blue-600"
                />
                <span>{BATTERY_PLACEMENT_LABELS[option]}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      <AutocompleteInput
        label="Модель элемента питания"
        value={batteryModel}
        onChange={onBatteryModelChange}
        fieldName="battery_model"
        placeholder="Например: HR 1234W"
      />

      {isUps && (
        <AutocompleteInput
          label="Размер элемента питания (ДхШхВ) мм"
          value={batterySize}
          onChange={onBatterySizeChange}
          fieldName="battery_size"
          placeholder="Например: 151x65x94"
        />
      )}

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Количество элементов питания
        </label>
        <input
          type="number"
          min={1}
          max={32}
          value={batteryCountStr}
          onChange={(e) => onBatteryCountChange(e.target.value)}
          placeholder={isUps ? 'Например: 2' : '1'}
          className="w-full px-3 py-2.5 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 text-base"
        />
      </div>

      {slotCount > 0 ? (
        <>
          <div className="pt-2 border-t border-blue-200/70 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-gray-800">
                Дата последней замены аккумуляторов
              </h4>
              {slotCount >= 2 && (
                <button
                  type="button"
                  onClick={handleMarkAllReplacedToday}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-white border border-blue-300 text-blue-700 rounded-lg hover:bg-blue-50"
                >
                  <CalendarCheck className="w-3.5 h-3.5" />
                  {slotCount === 2 ? 'Оба заменены сегодня' : 'Все заменены сегодня'}
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              {replacements.map((slot, idx) => (
                <div
                  key={slot.slot_index}
                  className="bg-white border border-gray-200 rounded-lg p-3 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-gray-700 uppercase tracking-wide">
                      {slot.slot_label}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleMarkSlotToday(idx)}
                      className="text-xs text-blue-600 hover:text-blue-800 font-medium"
                    >
                      Заменён сегодня
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">Дата замены</label>
                      <input
                        type="date"
                        value={slot.replaced_at ?? ''}
                        onChange={(e) => {
                          const nextDate = e.target.value || null
                          updateReplacement(idx, {
                            replaced_at: nextDate,
                            replaced_by:
                              nextDate && !slot.replaced_by
                                ? currentUserDisplay || null
                                : slot.replaced_by,
                          })
                        }}
                        className="w-full px-2.5 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">Кем заменён</label>
                      <input
                        type="text"
                        value={slot.replaced_by ?? ''}
                        onChange={(e) =>
                          updateReplacement(idx, { replaced_by: e.target.value || null })
                        }
                        placeholder={currentUserDisplay || 'ФИО или email'}
                        className="w-full px-2.5 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-blue-200/70 space-y-3">
            <h4 className="text-sm font-semibold text-gray-800">
              Последние измерения аккумуляторов
            </h4>
            <div className="space-y-2.5">
              {measurements.map((slot, idx) => {
                const status = classifyBatteryCapacity(slot.residual_capacity, thresholds)
                const badge = STATUS_BADGE[status]
                return (
                  <div
                    key={slot.slot_index}
                    className="bg-white border border-gray-200 rounded-lg p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-700 uppercase tracking-wide">
                        {slot.slot_label}
                      </span>
                      {badge && (
                        <span className={`px-2 py-0.5 text-xs rounded-full font-medium ${badge.className}`}>
                          {badge.label}
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs text-gray-500 mb-1">Напряжение (В)</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={slot.voltage ?? ''}
                          onChange={(e) => {
                            const raw = e.target.value
                            const parsed = raw === '' ? null : Number(raw)
                            updateMeasurement(idx, {
                              voltage: parsed !== null && Number.isFinite(parsed) ? parsed : null,
                            })
                          }}
                          placeholder="12.6"
                          className="w-full px-2.5 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-500 mb-1">
                          Остаточная ёмкость (%)
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          max="100"
                          value={slot.residual_capacity ?? ''}
                          onChange={(e) => {
                            const raw = e.target.value
                            const parsed = raw === '' ? null : Number(raw)
                            updateMeasurement(idx, {
                              residual_capacity:
                                parsed !== null && Number.isFinite(parsed) ? parsed : null,
                            })
                          }}
                          placeholder="85"
                          className="w-full px-2.5 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </>
      ) : (
        <p className="text-xs text-blue-700">
          Укажите количество элементов питания, чтобы заполнить данные о заменах и измерениях.
        </p>
      )}
    </div>
  )
}
