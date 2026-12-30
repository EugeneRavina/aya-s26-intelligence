import type { IBatteryState, IBatteryUse } from '../types.ts'

// "u0a123" is app 123 of profile 0; plain numbers are system user IDs
export function parseUid(token: string) {
  const app = token.match(/^u(\d+)([asi])(\d+)$/)
  if (app) {
    const base = { a: 10000, s: 0, i: 99000 }[app[2] as 'a' | 's' | 'i']
    return Number(app[1]) * 100000 + base + Number(app[3])
  }
  return /^\d+$/.test(token) ? Number(token) : null
}

// The "Estimated power use" section of "dumpsys batterystats --charged"
export function parseBatteryUse(text: string): IBatteryUse | null {
  const lines = text.split('\n')
  const start = lines.findIndex((l) => /Estimated power use \(mAh\):/.test(l))
  if (start < 0) return null

  const clock = text.match(/Start clock time: (\d{4}-\d\d-\d\d)-(\d\d)-(\d\d)/)
  const number = (pattern: RegExp) => {
    const match = text.match(pattern)
    return match ? Number(match[1]) : null
  }

  const use: IBatteryUse = {
    since: clock ? `${clock[1]} ${clock[2]}:${clock[3]}` : null,
    onBattery:
      text.match(/Time on battery: ([^(]+?) \(/)?.[1].replace(/ \d+ms$/, '') ??
      null,
    capacityMah: number(/Capacity: (\d+(?:\.\d+)?)/),
    drainMah: number(/actual drain: (\d+(?:\.\d+)?)/),
    apps: [],
  }

  // The app whose breakdown is on the next line
  let app: IBatteryUse['apps'][number] | null = null
  for (const line of lines.slice(start + 1)) {
    if (!line.trim()) continue
    if (/^ {0,2}\S/.test(line)) {
      const header = line.match(/^ {2}UID (\S+): (\d+(?:\.\d+)?)/)
      // Anything else this far out starts the next section
      if (!header) break
      const uid = parseUid(header[1])
      app = uid === null ? null : { uid, mah: Number(header[2]), parts: {} }
      if (app) use.apps.push(app)
    } else if (app && /^ {6}[a-z_]+=/.test(line)) {
      // The first such line is the total; later ones split it by screen state
      for (const [, name, mah] of line.matchAll(
        /(?:^|\s)([a-z_]+)=(\d+(?:\.\d+)?)/g
      )) {
        app.parts[name] = Number(mah)
      }
      app = null
    }
  }
  return use
}

// dumpsys battery
export function parseBatteryState(text: string): IBatteryState {
  const field = (name: string) => {
    const match = text.match(new RegExp(`^\\s+${name}: (-?\\d+)`, 'm'))
    return match ? Number(match[1]) : null
  }
  const temperature = field('temperature')

  return {
    level: field('level'),
    // Reported in tenths of a degree
    temperatureC: temperature === null ? null : temperature / 10,
  }
}
