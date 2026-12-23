import type { CctvCamera } from '@/types'

/**
 * Computes the next camera number relative to the last created camera in the list.
 * Supports plain integers ("1" -> "2"), zero-padded ("01" -> "02"), and prefixed ("CAM-09" -> "CAM-10").
 */
export function getNextCameraNumber(
  cameras: Array<Pick<CctvCamera, 'camera_number' | 'created_at'>>
): string {
  if (cameras.length === 0) return '1'

  // Pick the most recently created camera (by created_at, falling back to last in array)
  let latest = cameras[cameras.length - 1]
  let latestTs = Date.parse(latest.created_at || '') || 0
  for (const cam of cameras) {
    const ts = Date.parse(cam.created_at || '') || 0
    if (ts >= latestTs) {
      latestTs = ts
      latest = cam
    }
  }

  const raw = (latest.camera_number ?? '').trim()
  if (!raw) return String(cameras.length + 1)

  const match = raw.match(/^(.*?)(\d+)$/)
  if (!match) return String(cameras.length + 1)

  const [, prefix, digits] = match
  const nextNum = parseInt(digits, 10) + 1
  const padded = String(nextNum).padStart(digits.length, '0')
  return `${prefix}${padded}`
}

/**
 * Collects unique non-empty trimmed strings sorted in Russian/numeric order.
 */
export function collectUniqueOptions(values: Array<string | null | undefined>): string[] {
  const seen = new Set<string>()
  for (const v of values) {
    const s = (v ?? '').trim()
    if (s) seen.add(s)
  }
  return Array.from(seen).sort((a, b) =>
    a.localeCompare(b, 'ru', { numeric: true, sensitivity: 'base' })
  )
}
