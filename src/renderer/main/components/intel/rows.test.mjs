// All sample data here is made up.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  appColumns,
  appRows,
  formatKb,
  hasAccess,
  processRows,
  serviceRows,
  searchRows,
  sortRows,
} from './rows.ts'

const app = (packageName, extra) => ({
  packageName,
  versionName: '1',
  installer: null,
  system: false,
  disabled: false,
  permissions: [],
  ...extra,
})

const snapshot = {
  scannedUser: 0,
  apps: [
    app('com.example.one', {
      permissions: [
        { name: 'android.permission.CAMERA', granted: true },
        { name: 'android.permission.RECORD_AUDIO', granted: false },
      ],
    }),
    app('com.example.two', { permissions: null }),
  ],
  processes: [
    { packageName: 'com.example.one', userId: 0, rssKb: 1000 },
    { packageName: 'com.example.one', userId: 0, rssKb: 500 },
    { packageName: 'com.example.one', userId: 10, rssKb: 900 },
  ],
  services: null,
}

test('apps are joined with their own profile processes', () => {
  const [one, two] = appRows(snapshot)
  assert.deepEqual(
    [one.granted, one.running, one.memoryKb, one.serviceCount],
    [1, 2, 1500, null]
  )
  // Not reported and not running are different from zero permissions
  assert.deepEqual([two.granted, two.running, two.memoryKb], [null, 0, null])
})

test('sensitive access means granted, not only requested', () => {
  const [one, two] = snapshot.apps
  assert.equal(hasAccess(one, 'Camera'), true)
  assert.equal(hasAccess(one, 'Microphone'), false)
  assert.equal(hasAccess(two, 'Camera'), false)
})

test('missing values sort last in both directions', () => {
  const rows = appRows(snapshot)
  const memory = appColumns.find((c) => c.id === 'memory')
  for (const descending of [false, true]) {
    const sorted = sortRows(rows, memory, descending)
    assert.equal(sorted.at(-1).packageName, 'com.example.two')
  }
})

test('search looks at the text shown', () => {
  const rows = appRows(snapshot)
  assert.equal(searchRows(rows, appColumns, 'not reported').length, 1)
  assert.equal(searchRows(rows, appColumns, 'EXAMPLE.ONE').length, 1)
  assert.equal(searchRows(rows, appColumns, ' ').length, 2)
})

test('memory sizes', () => {
  assert.equal(formatKb(null), '—')
  assert.equal(formatKb(512), '512 KB')
  assert.equal(formatKb(2048), '2.0 MB')
})

test('apps are shown by name, and found by package name too', () => {
  const info = { 'com.example.two': { label: 'Alpha', icon: 'data:x' } }
  const [one, two] = appRows(snapshot, info)
  assert.deepEqual([one.label, two.label, two.icon], [null, 'Alpha', 'data:x'])
  const rows = [one, two]
  assert.equal(searchRows(rows, appColumns, 'alpha')[0], two)
  assert.equal(searchRows(rows, appColumns, 'example.two')[0], two)
  assert.equal(sortRows(rows, appColumns[0], false)[0], two)
})

test('a scan read without app names still shows', () => {
  assert.equal(processRows(snapshot, undefined).length, 3)
  assert.deepEqual(serviceRows(snapshot, undefined), [])
})
