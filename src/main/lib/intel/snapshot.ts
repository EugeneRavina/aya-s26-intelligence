// Turns the cleaned raw outputs into one structured snapshot.
import type { IItem, ISnapshot } from './types.ts'
import {
  parsePackageDetails,
  parsePackageList,
  parsePackageNames,
} from './parse/packages.ts'
import { parseProcesses, parseTopCpu } from './parse/processes.ts'
import { parseServices } from './parse/services.ts'
import { parseComponents } from './parse/device.ts'
import { parseUsage } from './usage.ts'

type Parsed = Pick<
  ISnapshot,
  | 'apps'
  | 'processes'
  | 'services'
  | 'specialAccess'
  | 'checks'
  | 'battery'
  | 'batteryState'
  | 'network'
  | 'memory'
>

export function parseSnapshot(
  raw: Record<string, string>,
  items: Record<string, IItem>,
  user: number
): Parsed {
  // The text of a data set, or null if the device did not provide it
  const get = (name: string) =>
    items[name]?.status === 'ok' ? raw[name] : null
  const count = (text: string, pattern: RegExp) =>
    text.match(pattern)?.length ?? 0
  const checks: ISnapshot['checks'] = []

  const packageText = get('packages_all')
  const listed = packageText === null ? null : parsePackageList(packageText)

  const systemText = get('packages_system')
  const system = systemText === null ? null : parsePackageNames(systemText)
  // No output here means no disabled apps, unless the command was refused
  const disabled =
    items.packages_disabled?.status === 'unavailable'
      ? null
      : parsePackageNames(raw.packages_disabled ?? '')

  const detailText = get('package_details')
  const details =
    detailText === null ? null : parsePackageDetails(detailText, user)

  let apps: ISnapshot['apps'] = null
  if (listed) {
    apps = listed.map((app) => ({
      ...app,
      ...(details?.get(app.packageName) ?? {
        versionName: null,
        targetSdk: null,
        firstInstalled: null,
        lastUpdated: null,
        permissions: null,
      }),
      system: system ? system.has(app.packageName) : null,
      disabled: disabled ? disabled.has(app.packageName) : null,
    }))
    checks.push({
      name: 'apps',
      raw: count(packageText!, /^package:/gm),
      parsed: apps.length,
    })
    if (details) {
      checks.push({
        name: 'apps with details',
        raw: apps.length,
        parsed: apps.filter((app) => details.has(app.packageName)).length,
      })
    }
  }

  const processText = get('processes')
  let processes: ISnapshot['processes'] = null
  if (processText !== null) {
    const topText = get('top')
    processes = parseProcesses(
      processText,
      listed ?? [],
      topText === null ? null : parseTopCpu(topText)
    )
    checks.push({
      name: 'processes',
      // Every non-empty line except the header
      raw: count(processText, /^(?!USER\s).*\S.*$/gm),
      parsed: processes.length,
    })
  }

  const serviceText = get('services')
  let services: ISnapshot['services'] = null
  if (serviceText !== null) {
    services = parseServices(serviceText)
    checks.push({
      name: 'services',
      raw: count(serviceText, /\* ServiceRecord\{/g),
      parsed: services.length,
    })
  }

  // A setting that was never set reads as empty, which means none enabled
  const setting = (name: string) =>
    !items[name] || items[name].status === 'unavailable'
      ? null
      : parseComponents(raw[name])

  const usage = parseUsage(raw, items)
  checks.push(...usage.checks)

  return {
    apps,
    processes,
    services,
    battery: usage.battery,
    batteryState: usage.batteryState,
    network: usage.network,
    memory: usage.memory,
    specialAccess: {
      accessibility: setting('accessibility_enabled'),
      notificationListeners: setting('notification_listeners'),
    },
    checks,
  }
}
