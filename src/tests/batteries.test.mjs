import test from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_BATTERY_THRESHOLDS,
  getSlotLabels,
  syncBatteryReplacements,
  syncBatteryMeasurements,
  classifyBatteryCapacity,
  formatBatteryPlacement,
  validateBatteryThresholds,
  aggregateBatteryGroups,
} from '../lib/batteries.ts'

test('getSlotLabels: handles 0, 1, 2, and 3+ batteries', () => {
  assert.deepEqual(getSlotLabels(0), [])
  assert.deepEqual(getSlotLabels(1), ['АКБ №1'])
  assert.deepEqual(getSlotLabels(2), ['Левый', 'Правый'])
  assert.deepEqual(getSlotLabels(4), ['АКБ №1', 'АКБ №2', 'АКБ №3', 'АКБ №4'])
})

test('syncBatteryReplacements and syncBatteryMeasurements preserve existing slot data and resize', () => {
  const existingRepl = [
    { slot_index: 0, slot_label: 'Левый', replaced_at: '2026-10-01', replaced_by: 'Иванов Иван' },
    { slot_index: 1, slot_label: 'Правый', replaced_at: '2026-10-02', replaced_by: 'Петров Пётр' },
  ]
  const resizedRepl = syncBatteryReplacements(3, existingRepl)
  assert.equal(resizedRepl.length, 3)
  assert.equal(resizedRepl[0].slot_label, 'АКБ №1')
  assert.equal(resizedRepl[0].replaced_at, '2026-10-01')
  assert.equal(resizedRepl[2].replaced_at, null)

  const existingMeas = [
    { slot_index: 0, slot_label: 'АКБ №1', voltage: 12.6, residual_capacity: 85 },
  ]
  const resizedMeas = syncBatteryMeasurements(2, existingMeas)
  assert.equal(resizedMeas.length, 2)
  assert.equal(resizedMeas[0].slot_label, 'Левый')
  assert.equal(resizedMeas[0].voltage, 12.6)
  assert.equal(resizedMeas[1].slot_label, 'Правый')
  assert.equal(resizedMeas[1].residual_capacity, null)
})

test('classifyBatteryCapacity respects default and custom thresholds', () => {
  assert.equal(classifyBatteryCapacity(100, DEFAULT_BATTERY_THRESHOLDS), 'good')
  assert.equal(classifyBatteryCapacity(30, DEFAULT_BATTERY_THRESHOLDS), 'good')
  assert.equal(classifyBatteryCapacity(29.9, DEFAULT_BATTERY_THRESHOLDS), 'bad')
  assert.equal(classifyBatteryCapacity(20, DEFAULT_BATTERY_THRESHOLDS), 'bad')
  assert.equal(classifyBatteryCapacity(19.9, DEFAULT_BATTERY_THRESHOLDS), 'critical')
  assert.equal(classifyBatteryCapacity(0, DEFAULT_BATTERY_THRESHOLDS), 'critical')
  assert.equal(classifyBatteryCapacity(null, DEFAULT_BATTERY_THRESHOLDS), 'unknown')

  const custom = { good_min: 60, bad_min: 35 }
  assert.equal(classifyBatteryCapacity(60, custom), 'good')
  assert.equal(classifyBatteryCapacity(50, custom), 'bad')
  assert.equal(classifyBatteryCapacity(34, custom), 'critical')
})

test('validateBatteryThresholds enforces valid ordered percentages', () => {
  assert.equal(validateBatteryThresholds({ good_min: 30, bad_min: 20 }), null)
  assert.ok(validateBatteryThresholds({ good_min: 20, bad_min: 30 }))
  assert.ok(validateBatteryThresholds({ good_min: 30, bad_min: 0 }))
  assert.ok(validateBatteryThresholds({ good_min: 101, bad_min: 20 }))
})

test('aggregateBatteryGroups counts per size & model and sorts by size then model', () => {
  const parts = [
    {
      id: 'p1',
      name: 'ИБП 1',
      model: 'APC-1000',
      is_ups: true,
      battery_model: 'Delta HR 12-34',
      battery_size: '151x65x94',
      battery_count: 2,
      battery_measurements: [
        { slot_index: 0, slot_label: 'Левый', voltage: 12.7, residual_capacity: 82 },
        { slot_index: 1, slot_label: 'Правый', voltage: 11.9, residual_capacity: 25 },
      ],
      battery_replacements: null,
      workshop_id: 'w1',
      workshop_name: 'Цех 1',
      line_id: 'l1',
      line_name: 'Линия 1',
    },
    {
      id: 'p2',
      name: 'ИБП 2',
      model: 'Eaton 5P',
      is_ups: true,
      battery_model: 'CSB GP1272',
      battery_size: '151x65x94',
      battery_count: 1,
      battery_measurements: [
        { slot_index: 0, slot_label: 'АКБ №1', voltage: 10.8, residual_capacity: 15 },
      ],
      battery_replacements: null,
      workshop_id: 'w1',
      workshop_name: 'Цех 1',
      line_id: 'l2',
      line_name: 'Линия 2',
    },
    {
      id: 'p3',
      name: 'ИБП 3',
      model: 'APC-500',
      is_ups: true,
      battery_model: 'BB Battery',
      battery_size: '90x70x101',
      battery_count: 1,
      battery_measurements: [
        { slot_index: 0, slot_label: 'АКБ №1', voltage: 12.9, residual_capacity: 95 },
      ],
      battery_replacements: null,
      workshop_id: 'w2',
      workshop_name: 'Цех 2',
      line_id: 'l3',
      line_name: 'Линия 3',
    },
    {
      id: 'p4',
      name: 'Датчик',
      model: 'Omron',
      is_ups: false,
      battery_model: null,
      battery_size: null,
      battery_count: null,
      battery_measurements: null,
      battery_replacements: null,
      workshop_id: 'w1',
      line_id: 'l1',
    },
  ]

  const result = aggregateBatteryGroups(parts, DEFAULT_BATTERY_THRESHOLDS)
  assert.equal(result.totals.upsCount, 3)
  assert.equal(result.totals.total, 4)
  assert.equal(result.totals.good, 2)
  assert.equal(result.totals.bad, 1)
  assert.equal(result.totals.critical, 1)

  // Sorted by size (90x70x101 before 151x65x94 numeric), then model (CSB before Delta)
  assert.equal(result.groups.length, 3)
  assert.equal(result.groups[0].batterySize, '90x70x101')
  assert.equal(result.groups[1].batteryModel, 'CSB GP1272')
  assert.equal(result.groups[2].batteryModel, 'Delta HR 12-34')
  assert.equal(result.groups[2].good, 1)
  assert.equal(result.groups[2].bad, 1)
})

test('formatBatteryPlacement returns Russian label for internal and external_block', () => {
  assert.equal(formatBatteryPlacement('internal'), 'Элементы питания в составе бесперебойника')
  assert.equal(formatBatteryPlacement('external_block'), 'Элементы питания в отдельном блоке')
  assert.equal(formatBatteryPlacement(null), '—')
})

test('aggregateBatteryGroups separates and filters all / ups / battery', () => {
  const parts = [
    {
      id: 'u1',
      name: 'ИБП 1',
      model: 'APC',
      is_ups: true,
      is_battery: false,
      battery_placement: 'internal',
      battery_model: 'Delta 12-7',
      battery_size: '151x65x94',
      battery_count: 2,
      battery_measurements: [
        { slot_index: 0, slot_label: 'Левый', voltage: 12.6, residual_capacity: 80 },
        { slot_index: 1, slot_label: 'Правый', voltage: 12.5, residual_capacity: 75 },
      ],
      battery_replacements: null,
      workshop_id: 'w1',
      workshop_name: 'Цех 1',
      line_id: 'l1',
      line_name: 'Линия 1',
    },
    {
      id: 'b1',
      name: 'ПЛК контроллер',
      model: 'Siemens S7',
      is_ups: false,
      is_battery: true,
      battery_placement: null,
      battery_model: 'CR2032',
      battery_size: null,
      battery_count: 1,
      battery_measurements: [
        { slot_index: 0, slot_label: 'АКБ №1', voltage: 2.7, residual_capacity: 15 },
      ],
      battery_replacements: null,
      workshop_id: 'w1',
      workshop_name: 'Цех 1',
      line_id: 'l2',
      line_name: 'Линия 2',
    },
  ]

  const allRes = aggregateBatteryGroups(parts, DEFAULT_BATTERY_THRESHOLDS, 'all')
  assert.equal(allRes.totals.deviceCount, 2)
  assert.equal(allRes.totals.upsCount, 1)
  assert.equal(allRes.totals.batteryCount, 1)
  assert.equal(allRes.totals.total, 3)
  assert.equal(allRes.totals.good, 2)
  assert.equal(allRes.totals.critical, 1)

  const upsOnly = aggregateBatteryGroups(parts, DEFAULT_BATTERY_THRESHOLDS, 'ups')
  assert.equal(upsOnly.totals.deviceCount, 1)
  assert.equal(upsOnly.totals.total, 2)
  assert.equal(upsOnly.groups[0].items[0].sourceKind, 'ups')

  const batOnly = aggregateBatteryGroups(parts, DEFAULT_BATTERY_THRESHOLDS, 'battery')
  assert.equal(batOnly.totals.deviceCount, 1)
  assert.equal(batOnly.totals.total, 1)
  assert.equal(batOnly.groups[0].batterySize, 'Не указан')
  assert.equal(batOnly.groups[0].items[0].sourceKind, 'battery')
})
