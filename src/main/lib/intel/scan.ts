// Read-only device scan. It runs only the fixed commands listed here, and
// saves the cleaned raw output, a manifest and a parsed snapshot.
import { execFile } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import type { IItem, ISnapshot, Status } from './types.ts'
import { cleanOutputs, excludedProfiles } from './redact.ts'
import { parseUsers } from './parse/device.ts'
import { parseSnapshot } from './snapshot.ts'

function run(adbPath: string, args: string[]) {
  return new Promise<{
    code: number | string | null
    stdout: string
    stderr: string
  }>((resolve) => {
    execFile(
      adbPath,
      args,
      { maxBuffer: 256 * 1024 * 1024, timeout: 180000, windowsHide: true },
      (error, stdout, stderr) =>
        resolve({
          code: error ? (error.code ?? error.signal ?? 'failed') : null,
          stdout,
          stderr,
        })
    )
  })
}

export async function listDevices(adbPath: string) {
  const { code, stdout, stderr } = await run(adbPath, ['devices'])
  if (code !== null) throw new Error(`adb devices failed: ${stderr || code}`)
  return stdout
    .split(/\r?\n/)
    .map((line) => line.split('\t'))
    .filter(([, state]) => state === 'device')
    .map(([serial]) => serial)
}

// Measurements run first and one at a time, so the scan skews them less
const measurements = {
  top: 'top -b -n 1 -o PID,USER,%CPU,%MEM,RES,S,NAME',
  processes: 'ps -A -o USER,UID,PID,PPID,RSS,S,NAME',
  meminfo_proc: 'cat /proc/meminfo',
  cpuinfo: 'dumpsys cpuinfo',
}

function collections(user: number) {
  const listFlags = `-f -U -i --show-versioncode --user ${user}`
  return {
    packages_all: `pm list packages ${listFlags}`,
    packages_third_party: `pm list packages -3 ${listFlags}`,
    packages_system: `pm list packages -s ${listFlags}`,
    packages_disabled: `pm list packages -d --user ${user}`,
    package_details: 'dumpsys package packages',
    appops: 'dumpsys appops',
    usage_access: 'appops query-op GET_USAGE_STATS allow',
    accessibility: 'dumpsys accessibility',
    accessibility_enabled: `settings --user ${user} get secure enabled_accessibility_services`,
    notification_listeners: `settings --user ${user} get secure enabled_notification_listeners`,
    device_policy: 'dumpsys device_policy',
    services: 'dumpsys activity services',
    activity_processes: 'dumpsys activity processes',
    meminfo_apps: 'dumpsys meminfo',
    thermal: 'dumpsys thermalservice',
    battery: 'dumpsys battery',
    battery_stats: 'dumpsys batterystats --charged',
    // Everything Android has kept, not only what it counted since restarting
    network_stats: 'dumpsys netstats --full --uid',
    disk_stats: 'dumpsys diskstats',
  }
}

interface IOptions {
  adbPath: string
  serial: string
  // Parent folder; each scan gets its own timestamped folder inside
  scansDir: string
  // Called as each data set arrives from the phone
  onProgress?: (done: number, total: number) => void
}

export async function runScan(options: IOptions) {
  const { adbPath, serial, scansDir, onProgress } = options
  const shell = (command: string) =>
    run(adbPath, ['-s', serial, 'shell', command])
  async function value(command: string) {
    const { code, stdout } = await shell(command)
    return code === null ? stdout.trim() || null : null
  }

  const current = await value('am get-current-user')
  if (!/^\d+$/.test(current ?? '')) {
    throw new Error('Could not determine the current Android user.')
  }
  const user = Number(current)

  // Read the profiles first, so nothing is saved before it can be filtered
  const userList = await shell('pm list users')
  const users = parseUsers(userList.stdout)
  const excluded = excludedProfiles(users)
  if (excluded.includes(user)) {
    throw new Error('The current Android user is excluded from scans.')
  }

  const started = new Date()
  const outDir = path.join(
    scansDir,
    started.toISOString().replace(/[:.]/g, '-')
  )
  await fs.mkdir(outDir, { recursive: true })

  // Outputs stay in memory until they are filtered, so nothing from an
  // excluded profile is ever written to disk
  const outputs: Record<string, string> = {}
  const results: Record<
    string,
    { command: string; code: number | string | null; stderr: string }
  > = {}

  const total =
    Object.keys(measurements).length + Object.keys(collections(user)).length
  let done = 0

  async function collect(name: string, command: string) {
    const { code, stdout, stderr } = await shell(command)
    outputs[name] = stdout
    results[name] = { command, code, stderr }
    onProgress?.(++done, total)
  }

  for (const [name, command] of Object.entries(measurements)) {
    await collect(name, command)
  }
  const queue = Object.entries(collections(user))
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      let next: [string, string] | undefined
      while ((next = queue.shift())) {
        await collect(...next)
      }
    })
  )

  const { texts, removedLines, hiddenApps } = cleanOutputs(outputs, excluded)

  // "unavailable" and "empty" are kept apart from real data, never read as zero
  const items: Record<string, IItem> = {}
  for (const [name, { command, code, stderr }] of Object.entries(results)) {
    const text = texts[name]
    const refused = `${stderr}\n${outputs[name].slice(0, 500)}`.match(
      /^.*(Permission Denial|SecurityException|Can't find service|Permission denied|Unknown option|Bad -o).*$/m
    )

    let status: Status = 'ok'
    let note: string | undefined
    if (code !== null || refused) {
      status = 'unavailable'
      note =
        refused?.[0].trim() ||
        stderr.trim().split('\n')[0] ||
        `exit code ${code}`
    } else if (!text.trim() || text.trim() === 'null') {
      status = 'empty'
    }

    const file = `${name}.txt`
    await fs.writeFile(path.join(outDir, file), text)
    items[name] = {
      command,
      status,
      note,
      file,
      bytes: Buffer.byteLength(text),
      lines: text.split('\n').length,
      removedLines: removedLines[name],
    }
  }

  const snapshot: ISnapshot = {
    schema: 1,
    startedAt: started.toISOString(),
    finishedAt: new Date().toISOString(),
    device: {
      model: await value('getprop ro.product.model'),
      manufacturer: await value('getprop ro.product.manufacturer'),
      androidVersion: await value('getprop ro.build.version.release'),
      sdk: await value('getprop ro.build.version.sdk'),
      securityPatch: await value('getprop ro.build.version.security_patch'),
      build: await value('getprop ro.build.display.id'),
    },
    scannedUser: user,
    excludedProfiles: users
      .map((u) => u.id)
      .filter((id) => excluded.includes(id)),
    profilesMissingFromAppInventory: users
      .map((u) => u.id)
      .filter((id) => id !== user && !excluded.includes(id)),
    hiddenApps,
    items,
    ...parseSnapshot(texts, items, user),
  }

  // The manifest is the snapshot without the long lists
  const manifest: Partial<ISnapshot> = { ...snapshot }
  delete manifest.apps
  delete manifest.processes
  delete manifest.services
  delete manifest.specialAccess
  delete manifest.battery
  delete manifest.network
  const write = (file: string, data: unknown) =>
    fs.writeFile(path.join(outDir, file), JSON.stringify(data, null, 2))
  await write('manifest.json', manifest)
  await write('snapshot.json', snapshot)

  return { outDir, snapshot }
}

export function summarize(snapshot: ISnapshot) {
  const { hiddenApps } = snapshot
  const show = (list: unknown[] | null) =>
    list ? String(list.length) : 'unavailable'
  const unavailable = Object.entries(snapshot.items)
    .filter(([, item]) => item.status === 'unavailable')
    .map(([name]) => name)
  const mismatched = snapshot.checks.filter((c) => c.raw !== c.parsed)

  return [
    `Apps: ${show(snapshot.apps)}`,
    `Processes: ${show(snapshot.processes)}`,
    `Services: ${show(snapshot.services)}`,
    `Battery use entries: ${show(snapshot.battery?.apps ?? null)}`,
    `Network use entries: ${show(snapshot.network?.apps ?? null)}`,
    `Excluded profiles: ${snapshot.excludedProfiles.join(', ') || 'none'}`,
    hiddenApps === null
      ? 'Apps only in excluded profiles: could not be identified'
      : `Names removed of apps only in excluded profiles: ${hiddenApps}`,
    `Profiles without an app list: ${snapshot.profilesMissingFromAppInventory.join(', ') || 'none'}`,
    `Unavailable data: ${unavailable.join(', ') || 'none'}`,
    mismatched.length
      ? `Count mismatches: ${mismatched.map((c) => `${c.name} ${c.parsed}/${c.raw}`).join(', ')}`
      : 'Parsed counts match the raw output',
  ].join('\n')
}
