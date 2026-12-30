// All sample output here is made up.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  parseBatteryState,
  parseBatteryUse,
  parseUid,
} from './parse/battery.ts'
import { parseNetworkUse } from './parse/network.ts'
import { parseMemory, parseUsage } from './usage.ts'

const battery = `Statistics since last charge:
  Time on battery: 2h 3m 4s 5ms (70.0%) realtime, 1h 0m 0s 0ms (50.0%) uptime
  Start clock time: 2026-01-02-08-30-59
  Estimated power use (mAh):
    Capacity: 5000, Rated: 4855, Computed drain: 500, actual drain: 510
    Global
    screen: 9.00 apps: 0
      (on battery, screen on)
  UID u0a12: 45.5 fg: 1.0 (1m) bg: 0.5 (1s)
      cpu=30.0 cpu:bg=1.0 mobile_radio=2 wifi=3.5
      (on battery, screen on) cpu=99 wifi=99
  UID 1000: 7 bg: 1
      cpu=7
  All partial wake locks:
  UID u0a99: 1000
`

test('user ID forms', () => {
  assert.equal(parseUid('u0a12'), 10012)
  assert.equal(parseUid('u10a12'), 1010012)
  assert.equal(parseUid('1000'), 1000)
  assert.equal(parseUid('u0i3'), 99003)
  assert.equal(parseUid('other'), null)
})

test('battery use per app, from the total line only', () => {
  const use = parseBatteryUse(battery)
  assert.equal(use.since, '2026-01-02 08:30')
  assert.equal(use.onBattery, '2h 3m 4s')
  assert.deepEqual([use.capacityMah, use.drainMah], [5000, 510])
  assert.deepEqual(use.apps, [
    { uid: 10012, mah: 45.5, parts: { cpu: 30, mobile_radio: 2, wifi: 3.5 } },
    { uid: 1000, mah: 7, parts: { cpu: 7 } },
  ])
  assert.equal(parseBatteryUse('nothing here'), null)
})

test('battery level and temperature', () => {
  assert.deepEqual(parseBatteryState('  level: 67\n  temperature: 312\n'), {
    level: 67,
    temperatureC: 31.2,
  })
  assert.deepEqual(parseBatteryState(''), { level: null, temperatureC: null })
})

const ident = (type, uid) =>
  `  ident=[{type=${type}, metered=false}] uid=${uid} set=DEFAULT tag=0x0`

test('network bytes are summed per user ID and kind', () => {
  const use = parseNetworkUse(
    [
      'Xt stats:',
      '      st=100 rb=999 rp=1 tb=999 tp=1 op=0',
      'UID stats:',
      ident(1, 10012),
      '      st=7200 rb=10 rp=1 tb=1 tp=1 op=0',
      '      st=14400 rb=5 rp=1 tb=2 tp=1 op=0',
      ident(0, 10012),
      '      st=3600 rb=100 rp=1 tb=50 tp=1 op=0',
      ident(1, -5),
      '      st=7200 rb=1 rp=1 tb=1 tp=1 op=0',
      'UID tag stats:',
      ident(1, 10012),
      '      st=7200 rb=10000 rp=1 tb=1 tp=1 op=0',
    ].join('\n')
  )
  assert.equal(use.since, new Date(3600000).toISOString())
  assert.equal(use.blocks, 4)
  assert.deepEqual(use.apps[0], {
    uid: 10012,
    wifiRx: 15,
    wifiTx: 3,
    mobileRx: 100,
    mobileTx: 50,
    otherRx: 0,
    otherTx: 0,
  })
  assert.equal(use.apps[1].uid, -5)
  assert.equal(parseNetworkUse(''), null)
})

test('data the phone did not give stays null', () => {
  const usage = parseUsage(
    { battery_stats: battery },
    { battery_stats: { status: 'unavailable' } }
  )
  assert.equal(usage.battery, null)
  assert.equal(usage.network, null)
  assert.equal(usage.batteryState, null)
})

test('memory totals are read, and absence is not zero', () => {
  assert.deepEqual(
    parseMemory(
      'MemTotal:  8000000 kB\nMemFree: 10 kB\nMemAvailable: 3000000 kB\n'
    ),
    { totalKb: 8000000, availableKb: 3000000 }
  )
  assert.deepEqual(parseMemory('MemTotal: 5 kB\n'), {
    totalKb: 5,
    availableKb: null,
  })
  assert.equal(parseMemory(''), null)
})
