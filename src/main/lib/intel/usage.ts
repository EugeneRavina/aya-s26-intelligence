// Battery and network figures, read from the raw outputs of a scan
import type { IItem, ISnapshot } from './types.ts'
import { parseBatteryState, parseBatteryUse } from './parse/battery.ts'
import { parseNetworkUse } from './parse/network.ts'

export function parseMemory(text: string) {
  const read = (name: string) => {
    const match = text.match(new RegExp(`^${name}:\\s+(\\d+) kB`, 'm'))
    return match ? Number(match[1]) : null
  }
  const totalKb = read('MemTotal')
  return totalKb === null
    ? null
    : { totalKb, availableKb: read('MemAvailable') }
}

export function parseUsage(
  raw: Record<string, string>,
  items: Record<string, IItem>
) {
  const get = (name: string) =>
    items[name]?.status === 'ok' ? raw[name] : null
  const batteryText = get('battery_stats')
  const stateText = get('battery')
  const networkText = get('network_stats')

  const battery = batteryText === null ? null : parseBatteryUse(batteryText)
  const network = networkText === null ? null : parseNetworkUse(networkText)
  const batteryState = stateText === null ? null : parseBatteryState(stateText)

  const checks: ISnapshot['checks'] = []
  if (battery) {
    checks.push({
      name: 'battery entries',
      raw: batteryText!.match(/^ {2}UID \S+: /gm)?.length ?? 0,
      parsed: battery.apps.length,
    })
  }

  const memoryText = get('meminfo_proc')
  const memory = memoryText === null ? null : parseMemory(memoryText)

  return { battery, batteryState, network, memory, checks }
}
