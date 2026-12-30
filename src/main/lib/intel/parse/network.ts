import type { INetworkUse } from '../types.ts'

// The "UID stats" section of "dumpsys netstats detail": bytes per user ID and
// kind of network, in two-hour blocks
export function parseNetworkUse(text: string): INetworkUse | null {
  const lines = text.split('\n')
  const start = lines.findIndex((l) => l.trim() === 'UID stats:')
  if (start < 0) return null

  const apps = new Map<number, INetworkUse['apps'][number]>()
  let app: INetworkUse['apps'][number] | null = null
  let kind: 'wifi' | 'mobile' | 'other' = 'other'
  let first: number | null = null
  let blocks = 0

  for (const line of lines.slice(start + 1)) {
    // Tagged traffic is a part of these totals, so it must not be added again
    // The next section starts at the left edge
    if (line.trim() === 'UID tag stats:' || /^\S/.test(line)) break

    if (/^\s*ident=/.test(line)) {
      const uid = line.match(/ uid=(-?\d+)/)
      const type = line.match(/\{type=(-?\d+)/)?.[1]
      kind = type === '1' ? 'wifi' : type === '0' ? 'mobile' : 'other'
      if (!uid) {
        app = null
        continue
      }
      const id = Number(uid[1])
      app = apps.get(id) ?? {
        uid: id,
        wifiRx: 0,
        wifiTx: 0,
        mobileRx: 0,
        mobileTx: 0,
        otherRx: 0,
        otherTx: 0,
      }
      apps.set(id, app)
      continue
    }

    const block = line.match(/^\s*st=(\d+) rb=(\d+) .*?\btb=(\d+)/)
    if (block && app) {
      const time = Number(block[1])
      first = first === null ? time : Math.min(first, time)
      app[`${kind}Rx`] += Number(block[2])
      app[`${kind}Tx`] += Number(block[3])
      blocks++
    }
  }

  return {
    since: first === null ? null : new Date(first * 1000).toISOString(),
    blocks,
    apps: [...apps.values()],
  }
}
