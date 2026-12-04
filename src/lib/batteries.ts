import type {
  BatteryMeasurement,
  BatteryPlacement,
  BatteryReplacement,
  BatteryThresholds,
  Part,
  User,
} from '@/types'

export const BATTERY_PLACEMENT_LABELS: Record<BatteryPlacement, string> = {
  internal: 'Элементы питания в составе бесперебойника',
  external_block: 'Элементы питания в отдельном блоке',
}

export function formatBatteryPlacement(placement: BatteryPlacement | null | undefined): string {
  if (!placement) return '—'
  return BATTERY_PLACEMENT_LABELS[placement] ?? '—'
}

export const DEFAULT_BATTERY_THRESHOLDS: BatteryThresholds = {
  good_min: 30,
  bad_min: 20,
}

export type BatteryStatus = 'good' | 'bad' | 'critical' | 'unknown'
export type PowerSourceKind = 'ups' | 'battery'
export type BatteryCategoryFilter = 'all' | PowerSourceKind

export interface UpsPartWithLocation extends Part {
  workshop_name?: string
  line_name?: string
}

export interface BatterySlotDetail {
  partId: string
  partName: string
  partModel: string | null
  sourceKind: PowerSourceKind
  batteryPlacement: BatteryPlacement | null
  workshopId: string
  workshopName: string
  lineId: string
  lineName: string
  slotIndex: number
  slotLabel: string
  voltage: number | null
  residualCapacity: number | null
  status: BatteryStatus
  replacedAt: string | null
  replacedBy: string | null
}

export interface BatteryGroupSummary {
  key: string
  batterySize: string
  batteryModel: string
  total: number
  good: number
  bad: number
  critical: number
  unknown: number
  items: BatterySlotDetail[]
}

export interface BatteryAggregationResult {
  groups: BatteryGroupSummary[]
  totals: {
    total: number
    good: number
    bad: number
    critical: number
    unknown: number
    upsCount: number
    batteryCount: number
    deviceCount: number
  }
}

export function getSlotLabels(count: number): string[] {
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.min(32, Math.floor(count))) : 0
  if (safeCount === 0) return []
  if (safeCount === 2) return ['Левый', 'Правый']
  return Array.from({ length: safeCount }, (_, i) => `АКБ №${i + 1}`)
}

export function syncBatteryReplacements(
  count: number,
  existing?: BatteryReplacement[] | null
): BatteryReplacement[] {
  const labels = getSlotLabels(count)
  return labels.map((label, idx) => {
    const prev = existing?.[idx]
    return {
      slot_index: idx,
      slot_label: label,
      replaced_at: prev?.replaced_at ?? null,
      replaced_by: prev?.replaced_by ?? null,
    }
  })
}

export function syncBatteryMeasurements(
  count: number,
  existing?: BatteryMeasurement[] | null
): BatteryMeasurement[] {
  const labels = getSlotLabels(count)
  return labels.map((label, idx) => {
    const prev = existing?.[idx]
    return {
      slot_index: idx,
      slot_label: label,
      voltage: prev?.voltage ?? null,
      residual_capacity: prev?.residual_capacity ?? null,
    }
  })
}

export function getUserDisplayName(user: Pick<User, 'first_name' | 'last_name' | 'email'> | null | undefined): string {
  if (!user) return ''
  const fullName = [user.last_name, user.first_name].filter(Boolean).join(' ').trim()
  return fullName || user.email || ''
}

export function classifyBatteryCapacity(
  capacity: number | null | undefined,
  thresholds: BatteryThresholds = DEFAULT_BATTERY_THRESHOLDS
): BatteryStatus {
  if (capacity === null || capacity === undefined || Number.isNaN(capacity)) {
    return 'unknown'
  }
  if (capacity >= thresholds.good_min) return 'good'
  if (capacity >= thresholds.bad_min) return 'bad'
  return 'critical'
}

export function validateBatteryThresholds(thresholds: BatteryThresholds): string | null {
  const { good_min, bad_min } = thresholds
  if (!Number.isFinite(good_min) || !Number.isFinite(bad_min)) {
    return 'Укажите числовые значения диапазонов'
  }
  if (bad_min <= 0 || good_min > 100) {
    return 'Значения должны быть в пределах от 1 до 100%'
  }
  if (bad_min >= good_min) {
    return 'Нижний порог «Плохие» должен быть меньше порога «Хорошие»'
  }
  return null
}

function compareGroupField(a: string, b: string, emptyPlaceholder: string): number {
  const aEmpty = a === emptyPlaceholder
  const bEmpty = b === emptyPlaceholder
  if (aEmpty && !bEmpty) return 1
  if (!aEmpty && bEmpty) return -1
  return a.localeCompare(b, 'ru', { numeric: true, sensitivity: 'base' })
}

export function aggregateBatteryGroups(
  parts: UpsPartWithLocation[],
  thresholds: BatteryThresholds = DEFAULT_BATTERY_THRESHOLDS,
  categoryFilter: BatteryCategoryFilter = 'all'
): BatteryAggregationResult {
  const groupMap = new Map<string, BatteryGroupSummary>()
  const totals = {
    total: 0,
    good: 0,
    bad: 0,
    critical: 0,
    unknown: 0,
    upsCount: 0,
    batteryCount: 0,
    deviceCount: 0,
  }

  for (const part of parts) {
    const sourceKind: PowerSourceKind | null = part.is_ups
      ? 'ups'
      : part.is_battery
        ? 'battery'
        : null
    if (!sourceKind) continue
    if (categoryFilter !== 'all' && sourceKind !== categoryFilter) continue

    if (sourceKind === 'ups') {
      totals.upsCount += 1
    } else {
      totals.batteryCount += 1
    }
    totals.deviceCount += 1

    const slotCount =
      part.battery_count !== null && part.battery_count !== undefined
        ? Math.max(0, part.battery_count)
        : (part.battery_measurements?.length ?? 0)

    if (slotCount === 0) continue

    const sizeLabel = sourceKind === 'ups' ? (part.battery_size?.trim() || 'Не указан') : 'Не указан'
    const modelLabel = part.battery_model?.trim() || 'Не указана'
    const groupKey = `${sizeLabel.toLowerCase()}|||${modelLabel.toLowerCase()}`

    let group = groupMap.get(groupKey)
    if (!group) {
      group = {
        key: groupKey,
        batterySize: sizeLabel,
        batteryModel: modelLabel,
        total: 0,
        good: 0,
        bad: 0,
        critical: 0,
        unknown: 0,
        items: [],
      }
      groupMap.set(groupKey, group)
    }

    const labels = getSlotLabels(slotCount)
    for (let i = 0; i < labels.length; i += 1) {
      const meas = part.battery_measurements?.[i]
      const repl = part.battery_replacements?.[i]
      const status = classifyBatteryCapacity(meas?.residual_capacity, thresholds)

      group.total += 1
      group[status] += 1
      totals.total += 1
      totals[status] += 1

      group.items.push({
        partId: part.id,
        partName: part.name,
        partModel: part.model,
        sourceKind,
        batteryPlacement: sourceKind === 'ups' ? (part.battery_placement ?? null) : null,
        workshopId: part.workshop_id,
        workshopName: part.workshop_name || '—',
        lineId: part.line_id,
        lineName: part.line_name || '—',
        slotIndex: i,
        slotLabel: labels[i],
        voltage: meas?.voltage ?? null,
        residualCapacity: meas?.residual_capacity ?? null,
        status,
        replacedAt: repl?.replaced_at ?? null,
        replacedBy: repl?.replaced_by ?? null,
      })
    }
  }

  const groups = Array.from(groupMap.values()).sort((a, b) => {
    const sizeCmp = compareGroupField(a.batterySize, b.batterySize, 'Не указан')
    if (sizeCmp !== 0) return sizeCmp
    return compareGroupField(a.batteryModel, b.batteryModel, 'Не указана')
  })

  return { groups, totals }
}
