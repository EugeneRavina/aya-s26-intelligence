// All sample data here is made up.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  accessRows,
  batteryRows,
  formatBytes,
  networkRows,
} from './usageRows.ts'

const snapshot = {
  apps: [
    { uid: 10001, packageName: 'com.example.one' },
    { uid: 10002, packageName: 'com.example.twin.a' },
    { uid: 10002, packageName: 'com.example.twin.b' },
  ],
  battery: {
    apps: [10001, 10002, 1000, 1010001, 99001, 10999].map((uid) => ({
      uid,
      mah: 1,
      parts: {},
    })),
  },
  network: {
    apps: [
      {
        uid: -5,
        wifiRx: 1,
        wifiTx: 2,
        mobileRx: 3,
        mobileTx: 4,
        otherRx: 5,
        otherTx: 6,
      },
    ],
  },
  specialAccess: {
    accessibility: ['com.example.one/.Helper'],
    notificationListeners: null,
  },
}
const info = { 'com.example.one': { label: 'One', icon: null } }

test('a user ID is named after its app only when it has exactly one', () => {
  const rows = batteryRows(snapshot, info)
  assert.deepEqual(
    rows.map((r) => r.name),
    [
      'One',
      '2 apps sharing user ID 10002',
      'Android system',
      'One (profile 10)',
      'Isolated process 99001',
      'App not in the list (user ID 10999)',
    ]
  )
  assert.equal(rows[1].packageName, null)
})

test('network totals include every kind of network', () => {
  const [row] = networkRows(snapshot, info)
  assert.deepEqual([row.name, row.total], ['Removed apps', 21])
})

test('special access', () => {
  assert.deepEqual(accessRows(snapshot, info), [
    {
      packageName: 'com.example.one',
      access: 'Accessibility',
      component: '.Helper',
      label: 'One',
      icon: null,
    },
  ])
  const none = {
    specialAccess: { accessibility: null, notificationListeners: null },
  }
  assert.equal(accessRows(none, info), null)
})

test('byte sizes', () => {
  assert.equal(formatBytes(500), '500 B')
  assert.equal(
    formatBytes(2048),
    '2.0 MB'.replace('MB', 'KB').replace('2.0', '2')
  )
})
