// Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

delete process.env.AYA_ALLOW_CHANGES
const { isAllowed, isReadOnly } = await import('./policy.ts')

test('read-only mode is on by default', () => {
  assert.equal(isReadOnly, true)
})

test('actions that change the phone are blocked', () => {
  const changing = [
    'installPackage',
    'uninstallPackage',
    'clearPackage',
    'disablePackage',
    'enablePackage',
    'stopPackage',
    'startPackage',
    'pushFile',
    'deleteFile',
    'deleteDir',
    'createDir',
    'moveFile',
    'createShell',
    'writeShell',
    'openAdbCli',
    'inputKey',
    'setFontScale',
    'root',
    'startWireless',
    'forward',
    'reverse',
    'reverseTcp',
    'startScrcpy',
    'showScreencast',
    'restartScreencast',
    'getWebviews',
    'startAvd',
    'stopAvd',
    'wipeAvdData',
  ]
  assert.deepEqual(changing.filter(isAllowed), [])
})

test('unknown actions are blocked', () => {
  assert.equal(isAllowed('somethingNew'), false)
})

test('reading the phone is allowed', () => {
  for (const channel of ['getPackages', 'getProcesses', 'getPerformance']) {
    assert.equal(isAllowed(channel), true, channel)
  }
})

// Fails when a handler is added or renamed, so that someone decides about it
test('exactly the expected handlers in the source are blocked', () => {
  const channels = new Set()
  const scan = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        scan(file)
      } else if (/\.(ts|js)$/.test(file)) {
        const source = fs.readFileSync(file, 'utf8')
        const calls = /(?:handleEvent|ipcMain\.handle)\(\s*'([\w-]+)'/g
        for (const [, channel] of source.matchAll(calls)) {
          channels.add(channel)
        }
      }
    }
  }
  scan('src/main')
  scan('src/share/main')
  // Libraries can register handlers too
  scan('node_modules/custom-electron-titlebar/main')

  const blocked = [...channels].filter((channel) => !isAllowed(channel)).sort()
  assert.deepEqual(
    blocked,
    [
      'clearPackage createDir createShell deleteDir deleteFile disablePackage',
      'enablePackage forward getWebviews inputKey installPackage killShell',
      'moveFile openAdbCli pushFile resizeShell restartScreencast reverse',
      'reverseTcp root setFontScale showScreencast startAvd startPackage',
      'startScrcpy startWireless stopAvd stopPackage uninstallPackage',
      'wipeAvdData writeShell',
    ]
      .join(' ')
      .split(' ')
  )
})
