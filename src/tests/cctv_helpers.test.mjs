import test from 'node:test'
import assert from 'node:assert/strict'
import { getNextCameraNumber, collectUniqueOptions } from '../lib/cctvHelpers.ts'

test('getNextCameraNumber handles empty, plain integer, zero-padded, and prefixed numbers', () => {
  assert.equal(getNextCameraNumber([]), '1')
  assert.equal(
    getNextCameraNumber([{ camera_number: '1', created_at: '2026-12-23T10:00:00Z' }]),
    '2'
  )
  assert.equal(
    getNextCameraNumber([
      { camera_number: '1', created_at: '2026-12-23T10:00:00Z' },
      { camera_number: '5', created_at: '2026-12-23T10:05:00Z' },
    ]),
    '6'
  )
  assert.equal(
    getNextCameraNumber([{ camera_number: '09', created_at: '2026-12-23T10:00:00Z' }]),
    '10'
  )
  assert.equal(
    getNextCameraNumber([{ camera_number: 'CAM-03', created_at: '2026-12-23T10:00:00Z' }]),
    'CAM-04'
  )
})

test('collectUniqueOptions deduplicates, trims, and sorts values', () => {
  assert.deepEqual(
    collectUniqueOptions(['  Hikvision ', '', null, 'Hikvision', 'Dahua', undefined]),
    ['Dahua', 'Hikvision']
  )
})
