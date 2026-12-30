// All sample data here is made up.
import test from 'node:test'
import assert from 'node:assert/strict'
import { toHistoryScan } from './history/convert.ts'
import { compareScans } from './history/compare.ts'
import { openHistory } from './history/db.ts'

const app = (packageName, extra) => ({
  packageName,
  versionCode: 1,
  versionName: '1.0',
  installer: null,
  disabled: false,
  permissions: [],
  ...extra,
})
const grant = (name, granted = true) => ({
  name: 'android.permission.' + name,
  granted,
})
const service = (name, userId = 0) => ({
  userId,
  component: `com.example.one/.${name}`,
  packageName: 'com.example.one',
})
const snapshot = (day, extra) => ({
  startedAt: `2026-01-0${day}T00:00:00.000Z`,
  device: { model: 'PHONE' },
  scannedUser: 0,
  apps: [],
  processes: [],
  services: [],
  specialAccess: { accessibility: [], notificationListeners: [] },
  ...extra,
})

const first = toHistoryScan('a', snapshot(1, { services: [service('Seen')] }))
const second = toHistoryScan(
  'b',
  snapshot(2, {
    apps: [
      app('com.example.one', { permissions: [grant('CAMERA')] }),
      app('com.example.gone'),
      app('com.example.shared', { permissions: null }),
    ],
    services: [service('Old')],
  })
)
const third = toHistoryScan(
  'c',
  snapshot(3, {
    apps: [
      app('com.example.one', {
        versionCode: 2,
        versionName: '2.0',
        disabled: true,
        permissions: [grant('RECORD_AUDIO'), grant('CAMERA', false)],
      }),
      app('com.example.new'),
      app('com.example.shared', { permissions: null }),
    ],
    services: [service('Old'), service('Seen'), service('New'), service('New')],
    specialAccess: {
      accessibility: ['com.example.new/.Helper'],
      notificationListeners: null,
    },
  })
)

const items = (comparison, id) =>
  comparison.sections
    .find((s) => s.id === id)
    .items?.map((i) => `${i.packageName}: ${i.detail}`) ?? null

function history() {
  const db = openHistory(':memory:')
  for (const scan of [first, second, third]) db.add(scan)
  return db
}

test('a scan reads back as it was stored', () => {
  const db = history()
  assert.deepEqual(db.read('c'), third)
  assert.equal(db.read('nothing'), null)
  // Adding the same scan again must not duplicate it
  db.add(third)
  assert.deepEqual(db.read('c'), third)
  db.close()
})

test('changes between two scans', () => {
  const db = history()
  const result = compareScans(
    db.read('b'),
    db.read('c'),
    db.servicesSeenBefore('PHONE', third.startedAt)
  )
  assert.deepEqual(items(result, 'installed'), [
    'com.example.new: Version 1.0, 0 permissions granted',
  ])
  assert.deepEqual(items(result, 'removed'), ['com.example.gone: Version 1.0'])
  assert.deepEqual(items(result, 'updated'), ['com.example.one: 1.0 → 2.0'])
  assert.deepEqual(items(result, 'state'), ['com.example.one: Now disabled'])
  assert.deepEqual(items(result, 'granted'), ['com.example.one: RECORD_AUDIO'])
  assert.deepEqual(items(result, 'revoked'), ['com.example.one: CAMERA'])
  assert.match(
    result.sections.find((s) => s.id === 'granted').note,
    /^Not compared for 1 app:/
  )
  assert.deepEqual(items(result, 'accessibility'), [
    'com.example.new: Turned on: .Helper',
  ])
  // Not available in one scan: cannot be compared, rather than "no changes"
  assert.equal(items(result, 'notifications'), null)
  // ".Seen" ran in the first scan, so it is not new
  assert.deepEqual(items(result, 'services'), ['com.example.one: .New'])
  db.close()
})

test('a removed scan leaves the history', () => {
  const db = history()
  db.remove('a')
  assert.deepEqual(db.ids().sort(), ['b', 'c'])
  assert.equal(db.servicesSeenBefore('PHONE', third.startedAt).size, 1)
  assert.equal(db.servicesSeenBefore('OTHER', third.startedAt).size, 0)
  db.close()
})

test('missing app lists are not reported as removals', () => {
  const unknown = { ...third, apps: null }
  const result = compareScans(second, unknown, new Set())
  assert.equal(items(result, 'removed'), null)
  assert.equal(items(result, 'installed'), null)
})
