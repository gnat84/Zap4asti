import test from 'node:test'
import assert from 'node:assert/strict'
import {
  normalizeUserRole,
  isActiveAdmin,
  canModifyWorkshopContent,
  canDeleteWorkshopContent,
  canManageWorkshops,
  canDeleteWorkshops,
  formatRoleLabel,
  canAccessStock,
  canViewCctv,
} from '../lib/permissions.ts'
import {
  DEFAULT_GOOGLE_SHEET_CONFIG,
  extractGoogleSheetIds,
  buildGoogleSheetCsvUrl,
  parseCsvRows,
  parseStockMapFromCsv,
  lookupQuantityByInventoryNumber,
} from '../lib/googleSheets.ts'

test('permissions: responsible can modify and delete only in assigned workshops', () => {
  const resp = {
    role: 'responsible',
    is_active: true,
    responsible_workshop_ids: ['ws-1', 'ws-3'],
  }

  assert.equal(isActiveAdmin(resp), false)
  assert.equal(canManageWorkshops(resp), false)
  assert.equal(canDeleteWorkshops(resp), false)

  assert.equal(canModifyWorkshopContent(resp, 'ws-1'), true)
  assert.equal(canDeleteWorkshopContent(resp, 'ws-1'), true)
  assert.equal(canModifyWorkshopContent(resp, 'ws-3'), true)
  assert.equal(canDeleteWorkshopContent(resp, 'ws-3'), true)

  assert.equal(canModifyWorkshopContent(resp, 'ws-2'), false)
  assert.equal(canDeleteWorkshopContent(resp, 'ws-2'), false)
  assert.equal(canModifyWorkshopContent(resp, null), false)
})

test('permissions: deactivated responsible loses all workshop permissions', () => {
  const inactiveResp = {
    role: 'responsible',
    is_active: false,
    responsible_workshop_ids: ['ws-1'],
  }
  assert.equal(canModifyWorkshopContent(inactiveResp, 'ws-1'), false)
  assert.equal(canDeleteWorkshopContent(inactiveResp, 'ws-1'), false)
  assert.equal(normalizeUserRole('responsible'), 'responsible')
  assert.equal(formatRoleLabel('responsible'), 'Ответственный')
})

test('permissions: admin and standard user retain expected capabilities', () => {
  const admin = { role: 'admin', is_active: true, responsible_workshop_ids: [] }
  const user = { role: 'user', is_active: true, responsible_workshop_ids: [] }

  assert.equal(canDeleteWorkshops(admin), true)
  assert.equal(canModifyWorkshopContent(admin, 'any'), true)
  assert.equal(canDeleteWorkshopContent(admin, 'any'), true)

  assert.equal(canManageWorkshops(user), true)
  assert.equal(canDeleteWorkshops(user), false)
  assert.equal(canModifyWorkshopContent(user, 'any'), true)
  assert.equal(canDeleteWorkshopContent(user, 'any'), false)
})

test('permissions: canAccessStock follows admin role and per-user checkbox', () => {
  assert.equal(canAccessStock({ role: 'admin', is_active: true, can_view_stock: false }), true)
  assert.equal(canAccessStock({ role: 'admin', is_active: false, can_view_stock: true }), false)
  assert.equal(canAccessStock({ role: 'user', is_active: true, can_view_stock: false }), false)
  assert.equal(canAccessStock({ role: 'user', is_active: true, can_view_stock: true }), true)
  assert.equal(
    canAccessStock({ role: 'responsible', is_active: true, can_view_stock: true }),
    true
  )
  assert.equal(
    canAccessStock({ role: 'responsible', is_active: false, can_view_stock: true }),
    false
  )
})

test('permissions: canViewCctv allows only active admin and responsible assigned to CCTV workshop', () => {
  const cctvId = 'cctv-ws-1'
  const otherId = 'ws-2'
  assert.equal(canViewCctv({ role: 'admin', is_active: true, responsible_workshop_ids: [] }, cctvId), true)
  assert.equal(canViewCctv({ role: 'responsible', is_active: true, responsible_workshop_ids: [cctvId] }, cctvId), true)
  assert.equal(canViewCctv({ role: 'responsible', is_active: true, responsible_workshop_ids: [otherId] }, cctvId), false)
  assert.equal(canViewCctv({ role: 'responsible', is_active: true, responsible_workshop_ids: [] }, cctvId), false)
  assert.equal(canViewCctv({ role: 'user', is_active: true, responsible_workshop_ids: [cctvId] }, cctvId), false)
  assert.equal(canViewCctv({ role: 'admin', is_active: false, responsible_workshop_ids: [] }, cctvId), false)
  assert.equal(canViewCctv({ role: 'responsible', is_active: false, responsible_workshop_ids: [cctvId] }, cctvId), false)
  assert.equal(canViewCctv(null, cctvId), false)
})

test('googleSheets: extracts spreadsheet ID and gid from URL or raw ID', () => {
  const fullUrl =
    'https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz_0123456789/edit?gid=98765#gid=98765'
  assert.deepEqual(extractGoogleSheetIds(fullUrl), {
    spreadsheetId: '1AbCdEfGhIjKlMnOpQrStUvWxYz_0123456789',
    gid: '98765',
  })
  assert.equal(
    buildGoogleSheetCsvUrl(fullUrl),
    'https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz_0123456789/gviz/tq?tqx=out:csv&gid=98765'
  )

  const rawId = '1AbCdEfGhIjKlMnOpQrStUvWxYz_0123456789'
  assert.deepEqual(extractGoogleSheetIds(rawId), { spreadsheetId: rawId, gid: null })
})

test('googleSheets: parses quoted CSV rows and looks up quantity by 1C or nomenclature code', () => {
  const csv = [
    '"Наименование","Номер 1С","Номенклатурный номер","Количество"',
    '"Датчик ""Omron"", 24V","001234","NOM-77-A","12 шт"',
    '"Реле","1C-9988","","4"',
  ].join('\r\n')

  const parsedRows = parseCsvRows(csv)
  assert.equal(parsedRows.length, 3)
  assert.equal(parsedRows[1][0], 'Датчик "Omron", 24V')

  const parsed = parseStockMapFromCsv(csv, DEFAULT_GOOGLE_SHEET_CONFIG)
  assert.equal(parsed.rowCount, 2)
  assert.equal(parsed.matchedColumns.code1cFound, true)
  assert.equal(parsed.matchedColumns.nomenclatureFound, true)
  assert.equal(parsed.matchedColumns.quantityFound, true)

  assert.equal(lookupQuantityByInventoryNumber(parsed.stockMap, '001234'), '12 шт')
  assert.equal(lookupQuantityByInventoryNumber(parsed.stockMap, 'nom-77-a '), '12 шт')
  assert.equal(lookupQuantityByInventoryNumber(parsed.stockMap, '1c-9988'), '4')
  assert.equal(lookupQuantityByInventoryNumber(parsed.stockMap, 'missing'), null)
})
