import test from 'node:test'
import assert from 'node:assert/strict'
import { getFileDisplayName, resolveDocPhotoUrls } from '../lib/utils.ts'
import { groupImagePartsByLocation } from '../lib/imagesGrouping.ts'

test('getFileDisplayName returns stored original filename when present', () => {
  const url = 'https://example.supabase.co/storage/v1/object/public/parts-files/lines/1765882342_abc123.pdf'
  const fileNames = { [url]: 'Схема электрическая Линии 1.pdf' }
  assert.equal(getFileDisplayName(url, fileNames), 'Схема электрическая Линии 1.pdf')
})

test('getFileDisplayName falls back to decoded URL segment or fallback', () => {
  const url = 'https://example.supabase.co/storage/v1/object/public/parts-files/lines/1765882342_abc123.pdf'
  assert.equal(getFileDisplayName(url, null), '1765882342_abc123.pdf')
  assert.equal(getFileDisplayName('', undefined, 'Файл 1'), 'Файл 1')
})

test('resolveDocPhotoUrls returns doc_photo_urls when present', () => {
  assert.deepEqual(resolveDocPhotoUrls({}), [])
  assert.deepEqual(
    resolveDocPhotoUrls({ doc_photo_urls: ['https://a/1.jpg', 'https://a/2.jpg'] }),
    ['https://a/1.jpg', 'https://a/2.jpg']
  )
})

test('groupImagePartsByLocation groups by workshop -> section (and no-section) -> line with counts', () => {
  const parts = [
    {
      id: 'p1',
      name: 'PLC S7-1200',
      model: '1214C',
      workshop_id: 'w1',
      workshop_name: 'Цех 1',
      line_id: 'l2',
      line_name: 'Линия Б',
      section_id: null,
      section_name: undefined,
      images: [
        { id: 'i1', name: 'Backup 1', path: '\\\\srv\\b1', created_at: '2026-12-01' },
      ],
    },
    {
      id: 'p2',
      name: 'HMI Panel',
      model: null,
      workshop_id: 'w1',
      workshop_name: 'Цех 1',
      line_id: 'l1',
      line_name: 'Линия А',
      section_id: 's1',
      section_name: 'Участок Розлив',
      images: [
        { id: 'i2', name: 'Img 1', path: '\\\\srv\\i1', created_at: '2026-12-02' },
        { id: 'i3', name: 'Img 2', path: '\\\\srv\\i2', created_at: '2026-12-03' },
      ],
    },
  ]

  const grouped = groupImagePartsByLocation(parts)
  assert.equal(grouped.length, 1)
  assert.equal(grouped[0].totalCount, 3)
  assert.equal(grouped[0].sections.length, 2)

  // Named section comes before no-section
  assert.equal(grouped[0].sections[0].sectionName, 'Участок Розлив')
  assert.equal(grouped[0].sections[0].isNoSection, false)
  assert.equal(grouped[0].sections[0].totalCount, 2)
  assert.equal(grouped[0].sections[0].lines[0].lineName, 'Линия А')
  assert.equal(grouped[0].sections[0].lines[0].totalCount, 2)

  assert.equal(grouped[0].sections[1].sectionName, 'Без участка (прямые линии)')
  assert.equal(grouped[0].sections[1].isNoSection, true)
  assert.equal(grouped[0].sections[1].totalCount, 1)
  assert.equal(grouped[0].sections[1].lines[0].lineName, 'Линия Б')
  assert.equal(grouped[0].sections[1].lines[0].totalCount, 1)

  // Search filter
  const filtered = groupImagePartsByLocation(parts, 'Розлив')
  assert.equal(filtered.length, 1)
  assert.equal(filtered[0].totalCount, 2)
  assert.equal(filtered[0].sections.length, 1)
})
