// All sample data here is made up.
import test from 'node:test'
import assert from 'node:assert/strict'
import { appSource, identify } from './identify.ts'

const fromPlay = { system: false, installer: 'com.android.vending' }
const sideloaded = {
  system: false,
  installer: 'com.google.android.packageinstaller',
}
const listed = { listed: true, name: 'Sample', developer: 'Sample Maker' }

test('source comes from what the phone reports', () => {
  assert.equal(appSource({ system: true, installer: null }), 'Preinstalled')
  assert.equal(appSource(fromPlay), 'Google Play')
  assert.equal(appSource(sideloaded), 'A file, installed by hand')
  assert.equal(appSource({ system: false, installer: null }), 'Not recorded')
  assert.equal(appSource({ system: false, installer: 'a.b' }), 'a.b')
})

test('a Play app is verified only when Play also installed it', () => {
  assert.equal(identify(fromPlay, listed).verified, true)
  assert.equal(identify(fromPlay, listed).confidence, 'High')
  const copy = identify(sideloaded, listed)
  assert.deepEqual([copy.verified, copy.confidence], [false, 'Low'])
})

test('without a source an app stays unknown', () => {
  for (const app of [fromPlay, sideloaded]) {
    const identity = identify(app)
    assert.equal(identity.summary, 'UNKNOWN / UNVERIFIED')
    assert.equal(identity.confidence, null)
  }
  assert.match(
    identify(sideloaded, { listed: false }).evidence.join(' '),
    /no entry/
  )
})
