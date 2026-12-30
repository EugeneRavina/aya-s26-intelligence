// All sample output here is made up.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  cleanOutputs,
  dropProfilePackages,
  dropProfiles,
  excludedProfiles,
  scrubIdentifiers,
} from './redact.ts'

test('Secure Folder is excluded by name and by its usual ID', () => {
  assert.deepEqual(excludedProfiles([]), [150])
  assert.deepEqual(
    excludedProfiles([
      { id: 0, name: 'Sam' },
      { id: 152, name: 'Secure Folder' },
    ]),
    [150, 152]
  )
})

test('blocks of an excluded profile go, the rest stays', () => {
  const text = [
    '  * Record{1 u150 com.hidden.app/.S}',
    '    packageName=com.hidden.app',
    ' stray=1',
    '',
    '    more=com.hidden.app',
    '  * Record{2 u0 com.example.one/.S}',
    '    ConnectionRecord{3 u150 com.hidden.app}',
    '    packageName=com.example.one',
    '  uid=15010001 set=DEFAULT',
    '    bucket=1',
    '  15010002=FOREGROUND',
    '  rxBytes=15010003',
    '  User 1500: kept',
  ].join('\n')
  assert.equal(
    dropProfiles(text, [150], true).text,
    [
      '  * Record{2 u0 com.example.one/.S}',
      '    packageName=com.example.one',
      '  rxBytes=15010003',
      '  User 1500: kept',
    ].join('\n')
  )
})

test('tables lose only the matching rows', () => {
  const text = ['12000 u150_a1 x', '  900 root y', '(user 150)', 'z'].join('\n')
  const result = dropProfiles(text, [150], false)
  assert.equal(result.text, '  900 root y\nz')
  assert.equal(result.removed, 2)
})

test('apps installed only in an excluded profile are removed', () => {
  const text = [
    'Packages:',
    '  Package [com.hidden.app] (1):',
    '    User 0: installed=false',
    '    User 150: installed=true',
    '  Package [com.example.one] (2):',
    '    User 0: installed=true',
    '    User 150: installed=true',
    'Hidden system packages:',
  ].join('\n')
  const result = dropProfilePackages(text, [150])
  assert.doesNotMatch(result.text, /hidden\.app/)
  assert.match(result.text, /com\.example\.one/)
  assert.match(result.text, /Hidden system packages:/)
  assert.equal(result.removed, 3)
})

test('network identifiers are removed', () => {
  const text = scrubIdentifiers(
    'ident=[{wifiNetworkKey="Home, Net"wpa2-psk, subscriberId=12345..., x=1}] SSID: "Cafe" 0a:1b:2c:3d:4e:5f 10:47:44'
  )
  assert.doesNotMatch(text, /Home|12345|Cafe|0a:1b/)
  assert.match(text, /x=1/)
  assert.match(text, /10:47:44/)
})

test('apps found only in an excluded profile are not named anywhere', () => {
  const { texts, hiddenApps } = cleanOutputs(
    {
      package_details: [
        'Packages:',
        '  Package [com.hidden.app] (1):',
        '    User 150: installed=true',
        '  Package [com.hidden.app.viewer] (2):',
        '    User 0: installed=true',
        '    queriesPackages=[com.hidden.app, com.hidden.app.viewer]',
      ].join('\n'),
      cpuinfo: '1% 5/com.hidden.app:push com.hidden.app.Main com.hidden.apps',
    },
    [150]
  )
  assert.equal(hiddenApps, 1)
  assert.match(
    texts.package_details,
    /queriesPackages=\[<excluded>, com\.hidden\.app\.viewer\]/
  )
  assert.equal(texts.cpuinfo, '1% 5/<excluded>:push <excluded> com.hidden.apps')
})

test('email addresses are removed, version suffixes are not', () => {
  const text = scrubIdentifiers(
    'Sync some.one+x@mail.example.co: 5ms android.hardware.wifi@1.0::IWifi'
  )
  assert.equal(
    text,
    'Sync <removed-email>: 5ms android.hardware.wifi@1.0::IWifi'
  )
})
