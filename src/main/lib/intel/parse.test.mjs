// All sample output here is made up. Never paste real scan data into tests.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  parsePackageDetails,
  parsePackageList,
  parsePackageNames,
} from './parse/packages.ts'
import { parseProcesses, parseTopCpu } from './parse/processes.ts'
import { parseServices } from './parse/services.ts'
import { parseComponents, parseUsers } from './parse/device.ts'
import { parseSnapshot } from './snapshot.ts'

const packageList = [
  'package:/data/app/~~ab==/com.example.one-cd==/base.apk=com.example.one versionCode:7  installer=com.android.vending uid:10001',
  'package:/system/app/Two/Two.apk=com.example.two versionCode:30  installer=null uid:1000',
  '',
].join('\n')

const packageDetails = `Packages:
  Package [com.example.one] (abc):
    appId=10001
    versionCode=7 minSdk=24 targetSdk=34
    versionName=1.2.3
    lastUpdateTime=2026-02-02 10:00:00
    install permissions:
      android.permission.INTERNET: granted=true
    User 0: ceDataInode=1 installed=true
      firstInstallTime=2026-01-01 09:00:00
      runtime permissions:
        android.permission.CAMERA: granted=false, flags=[ USER_SET]
    User 10: ceDataInode=2 installed=true
      firstInstallTime=2026-03-03 09:00:00
      runtime permissions:
        android.permission.CAMERA: granted=true
  Package [com.example.two] (def):
    sharedUser=SharedUserSetting{1 android.uid.system/1000}
    versionName=30

Hidden system packages:
  Package [com.example.two] (ffe):
    versionName=1
`

test('package list', () => {
  const [one, two] = parsePackageList(packageList)
  assert.equal(one.packageName, 'com.example.one')
  assert.equal(one.apkPath, '/data/app/~~ab==/com.example.one-cd==/base.apk')
  assert.equal(one.versionCode, 7)
  assert.equal(one.installer, 'com.android.vending')
  assert.equal(one.uid, 10001)
  assert.equal(two.installer, null)
})

test('package names', () => {
  assert.deepEqual(
    [
      ...parsePackageNames(
        'package:com.example.one\n' +
          'package:/system/Two.apk=com.example.two versionCode:1  installer=a.b uid:1\n'
      ),
    ],
    ['com.example.one', 'com.example.two']
  )
})

test('package details are read for the scanned user only', () => {
  const details = parsePackageDetails(packageDetails, 0)
  const one = details.get('com.example.one')
  assert.equal(one.versionName, '1.2.3')
  assert.equal(one.targetSdk, 34)
  assert.equal(one.firstInstalled, '2026-01-01 09:00:00')
  assert.deepEqual(one.permissions, [
    { name: 'android.permission.INTERNET', granted: true, kind: 'install' },
    { name: 'android.permission.CAMERA', granted: false, kind: 'runtime' },
  ])
  const two = details.get('com.example.two')
  // Not listed for a shared user ID: unknown, not "no permissions"
  assert.equal(two.permissions, null)
  // The hidden (factory) copy must not overwrite the installed one
  assert.equal(two.versionName, '30')
})

test('processes are linked to apps by name, then by app user ID', () => {
  const packages = parsePackageList(packageList)
  const ps = [
    'USER           UID   PID  PPID    RSS S NAME',
    'root             0     1     0   5000 S init',
    'u0_a1        10001   200     1   9000 S com.example.one:push',
    'u10_a1     1010001   201     1   9000 R some.other.name',
    'system        1000   300     1   9000 S system_server',
  ].join('\n')
  const cpu = parseTopCpu('  PID USER  %CPU\n  200 u0_a1 12.5 0.1 9M S x\n')
  const [init, push, work, system] = parseProcesses(ps, packages, cpu)

  assert.equal(init.packageName, null)
  assert.equal(init.cpuPercent, null)
  assert.deepEqual(
    [push.packageName, push.match, push.cpuPercent],
    ['com.example.one', 'name', 12.5]
  )
  assert.deepEqual(
    [work.packageName, work.match, work.userId],
    ['com.example.one', 'uid', 10]
  )
  assert.equal(system.packageName, null)
})

test('services', () => {
  const services = parseServices(`ACTIVITY MANAGER SERVICES
  User 0 active services:
  * ServiceRecord{1a u0 com.example.one/.Sync c:android}
    processName=com.example.one:sync
    permission=android.permission.BIND_JOB_SERVICE
    app=ProcessRecord{2b 200:com.example.one:sync/u0a1}
    startRequested=true delayedStop=false
  * ServiceRecord{3c u0 com.example.two/com.example.two.Idle c:com.example.two}
    processName=com.example.two
    app=null

  Connection bindings to services:
  * ConnectionRecord{4d u0 com.example.one/.Sync:@5e}
    app=ProcessRecord{9f 999:other/u0a9}
`)
  assert.equal(services.length, 2)
  assert.deepEqual(services[0], {
    component: 'com.example.one/.Sync',
    packageName: 'com.example.one',
    processName: 'com.example.one:sync',
    userId: 0,
    pid: 200,
    running: true,
    startRequested: true,
    permission: 'android.permission.BIND_JOB_SERVICE',
    foreground: null,
  })
  assert.equal(services[1].running, false)
  assert.equal(services[1].pid, null)
})

test('users and component settings', () => {
  assert.deepEqual(
    parseUsers('\tUserInfo{0:Sam:4c13} running\n\tUserInfo{150:Secure Folder:1}'),
    [
      { id: 0, name: 'Sam' },
      { id: 150, name: 'Secure Folder' },
    ]
  )
  assert.deepEqual(parseComponents('null\n'), [])
  assert.deepEqual(parseComponents('a.b/.C:d.e/.F\n'), ['a.b/.C', 'd.e/.F'])
})

test('unavailable data stays null and counts are checked', () => {
  const item = (status) => ({ status })
  const snapshot = parseSnapshot(
    { packages_all: packageList, processes: '', services: '' },
    {
      packages_all: item('ok'),
      processes: item('unavailable'),
      services: item('unavailable'),
    },
    0
  )
  assert.equal(snapshot.apps.length, 2)
  assert.equal(snapshot.apps[0].system, null)
  assert.equal(snapshot.apps[0].permissions, null)
  assert.equal(snapshot.processes, null)
  assert.equal(snapshot.services, null)
  assert.equal(snapshot.specialAccess.accessibility, null)
  assert.deepEqual(snapshot.checks, [{ name: 'apps', raw: 2, parsed: 2 }])
})
