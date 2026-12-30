// Runs scans for the app and reads saved ones back. Scans stay on this PC.
import { app, shell } from 'electron'
import fs from 'node:fs/promises'
import path from 'node:path'
import { handleEvent, resolve } from 'share/main/lib/util'
import { isDev } from 'share/common/util'
import * as window from 'share/main/lib/window'
import log from 'share/common/log'
import { getAdbPath } from '../adb/base'
import { listDevices, runScan } from './scan'
import { readAppInfo, saveAppInfo } from './appInfo'
import { parseUsage } from './usage'
import { openHistory } from './history/db'
import { toHistoryScan } from './history/convert'
import { compareScans } from './history/compare'
import type { IComparison } from './history/types'
import type {
  IScanInfo,
  IScanProgress,
  IScanView,
  ISnapshot,
} from './types'

const logger = log('intelScans')

// Scan folders are named after their start time
const scanId = /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-\d{3}Z$/

// Run from the source code, scans go to the folder beside the repository, where
// "npm run scan" also saves. An installed app uses its own data folder.
export const getScansDir = () =>
  isDev() ? resolve('../scans') : path.join(app.getPath('userData'), 'scans')

let running = false

// null tells the window that no scan is running
const report = (progress: IScanProgress | null) =>
  window.sendTo('main', 'scanProgress', progress)

// Without a serial, exactly one phone must be connected
export async function scanDevice(serial?: string) {
  if (running) throw new Error('A scan is already running.')
  running = true
  const win = window.getWin('main')
  // An indeterminate bar on the taskbar while the scan runs
  win?.setProgressBar(2)

  try {
    const adbPath = getAdbPath()
    const serials = await listDevices(adbPath)
    if (serial !== undefined && !serials.includes(serial)) {
      throw new Error('The selected phone is not connected and authorized.')
    }
    if (serial === undefined && serials.length !== 1) {
      throw new Error(
        `Connect and authorize exactly one phone (found ${serials.length}).`
      )
    }

    const device = serial ?? serials[0]
    report({ step: 'data', done: 0, total: 0 })
    const result = await runScan({
      adbPath,
      serial: device,
      scansDir: getScansDir(),
      onProgress: (done, total) => report({ step: 'data', done, total }),
    })
    const named = await saveAppInfo(
      getScansDir(),
      device,
      result.snapshot.apps?.map((a) => a.packageName) ?? [],
      (done, total) => report({ step: 'names', done, total })
    )
    window.sendTo('main', 'scanSaved')
    return { ...result, named }
  } finally {
    running = false
    report(null)
    win?.setProgressBar(-1)
  }
}

async function readJson(id: string, file: string) {
  if (!scanId.test(id)) throw new Error('Unknown scan.')
  const text = await fs.readFile(path.join(getScansDir(), id, file), 'utf8')
  return JSON.parse(text)
}

// Newest first
async function listScans() {
  const names = await fs.readdir(getScansDir()).catch(() => [])
  const scans: IScanInfo[] = []
  for (const id of names.filter((name) => scanId.test(name)).sort()) {
    try {
      await fs.access(path.join(getScansDir(), id, 'snapshot.json'))
      const manifest = await readJson(id, 'manifest.json')
      scans.unshift({
        id,
        startedAt: manifest.startedAt,
        model: manifest.device.model,
        androidVersion: manifest.device.androidVersion,
      })
    } catch (e) {
      // An interrupted scan has no snapshot
      logger.warn('skipping scan', id, e)
    }
  }
  return scans
}

// The history is brought up to date with the saved scans before each use, so
// a deleted scan disappears from it too
async function compare(fromId: string, toId: string): Promise<IComparison> {
  const ids = (await listScans()).map((scan) => scan.id)
  const history = openHistory(path.join(getScansDir(), 'history.db'))

  try {
    const stored = new Set(history.ids())
    for (const id of stored) {
      if (!ids.includes(id)) history.remove(id)
    }
    for (const id of ids.filter((id) => !stored.has(id))) {
      try {
        history.add(toHistoryScan(id, await readJson(id, 'snapshot.json')))
      } catch (e) {
        logger.warn('could not add scan to history', id, e)
      }
    }

    const from = history.read(fromId)
    const to = history.read(toId)
    if (!from || !to) throw new Error('One of these scans could not be read.')
    if (from.model !== to.model) {
      throw new Error('These scans are from different phones.')
    }
    const seen = history.servicesSeenBefore(to.model, to.startedAt)
    return compareScans(from, to, seen)
  } finally {
    history.close()
  }
}

// Scans saved before battery and network were read still have the raw output
async function addUsage(id: string, snapshot: ISnapshot) {
  if (snapshot.memory !== undefined) return snapshot

  const raw: Record<string, string> = {}
  for (const name of ['battery', 'battery_stats', 'network_stats', 'meminfo_proc']) {
    const file = path.join(getScansDir(), id, `${name}.txt`)
    raw[name] = await fs.readFile(file, 'utf8').catch(() => '')
  }
  const usage = parseUsage(raw, snapshot.items)
  return {
    ...snapshot,
    battery: usage.battery,
    batteryState: usage.batteryState,
    network: usage.network,
    memory: usage.memory,
  }
}

export function init() {
  handleEvent('compareScans', compare)
  handleEvent('listScans', listScans)
  handleEvent('readScan', async (id: string): Promise<IScanView> => {
    const snapshot: ISnapshot = await readJson(id, 'snapshot.json')
    return {
      ...(await addUsage(id, snapshot)),
      appInfo: await readAppInfo(getScansDir()),
    }
  })
  handleEvent('runScan', async (serial: string) => {
    const { outDir } = await scanDevice(serial)
    return path.basename(outDir)
  })
  handleEvent('openScanFolder', async () => {
    await fs.mkdir(getScansDir(), { recursive: true })
    await shell.openPath(getScansDir())
  })
}
