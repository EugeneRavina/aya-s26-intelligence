// App names and icons, asked from AYA's phone helper and kept on this PC, so
// saved scans can show them without a phone. One file serves all scans.
import { nativeImage } from 'electron'
import fs from 'node:fs/promises'
import path from 'node:path'
import log from 'share/common/log'
import { getPackageInfos } from '../adb/server'
import type { IAppInfo } from './types'

const logger = log('intelAppInfo')

const getFile = (dir: string) => path.join(dir, 'app-names.json')

export async function readAppInfo(
  dir: string
): Promise<Record<string, IAppInfo>> {
  try {
    return JSON.parse(await fs.readFile(getFile(dir), 'utf8'))
  } catch {
    return {}
  }
}

// A helper that stops answering must not leave the scan waiting forever
function withTimeout<T>(promise: Promise<T>, ms: number) {
  let timer: NodeJS.Timeout
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('The helper timed out')), ms)
    }),
  ]).finally(() => clearTimeout(timer))
}

// A small copy of the icon, as a data URL that works without the phone
async function downloadIcon(url: string) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(10000) })
    if (!response.ok) return null
    const image = nativeImage.createFromBuffer(
      Buffer.from(await response.arrayBuffer())
    )
    if (image.isEmpty()) return null
    return image.resize({ width: 40, height: 40, quality: 'good' }).toDataURL()
  } catch {
    return null
  }
}

// Returns how many of the apps got a name. Whatever was collected before a
// failure is still saved.
export async function saveAppInfo(
  dir: string,
  serial: string,
  packageNames: string[],
  onProgress: (done: number, total: number) => void
) {
  const all = await readAppInfo(dir)
  let named = 0

  try {
    onProgress(0, packageNames.length)
    for (let i = 0; i < packageNames.length; i += 50) {
      let wanted = packageNames.slice(i, i + 50)
      // AYA shares one request between callers, so the answer can belong to
      // the Application tab: ask again for anything it did not cover
      for (let attempt = 0; attempt < 2 && wanted.length; attempt++) {
        const infos = await withTimeout(
          getPackageInfos(serial, wanted),
          60000
        )
        const found = infos.filter((info) => wanted.includes(info.packageName))
        await Promise.all(
          found.map(async (info) => {
            all[info.packageName] = {
              label: info.label || info.packageName,
              icon: info.icon ? await downloadIcon(info.icon) : null,
            }
          })
        )
        named += found.length
        wanted = wanted.filter((name) =>
          found.every((info) => info.packageName !== name)
        )
      }
      onProgress(Math.min(i + 50, packageNames.length), packageNames.length)
    }
  } catch (e) {
    logger.warn('could not read all app names', e)
  }

  await fs.writeFile(getFile(dir), JSON.stringify(all))
  return named
}
