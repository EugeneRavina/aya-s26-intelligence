import type { IProcess } from '../types.ts'

// top -b -n 1 -o PID,... : CPU use by process ID
export function parseTopCpu(text: string) {
  const cpu = new Map<number, number>()
  for (const match of text.matchAll(/^\s*(\d+)\s+\S+\s+(\d+(?:\.\d+)?)\s/gm)) {
    cpu.set(Number(match[1]), Number(match[2]))
  }
  return cpu
}

// ps -A -o USER,UID,PID,PPID,RSS,S,NAME
export function parseProcesses(
  text: string,
  packages: { packageName: string; uid: number }[],
  cpu: Map<number, number> | null
): IProcess[] {
  const byAppId = new Map<number, string[]>()
  for (const { packageName, uid } of packages) {
    const appId = uid % 100000
    byAppId.set(appId, [...(byAppId.get(appId) ?? []), packageName])
  }
  const known = new Set(packages.map((p) => p.packageName))

  const processes: IProcess[] = []
  for (const line of text.split('\n')) {
    const match = line.match(
      /^(\S+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\S)\s+(.*?)\s*$/
    )
    if (!match) continue
    const [, user, uid, pid, ppid, rss, state, name] = match
    const appId = Number(uid) % 100000

    let packageName: string | null = null
    let how: IProcess['match'] = null
    const baseName = name.split(':')[0]
    const sharing = byAppId.get(appId) ?? []
    if (known.has(baseName)) {
      packageName = baseName
      how = 'name'
    } else if (appId >= 10000 && sharing.length === 1) {
      // Only app user IDs: system IDs are shared by many packages
      packageName = sharing[0]
      how = 'uid'
    }

    processes.push({
      pid: Number(pid),
      ppid: Number(ppid),
      uid: Number(uid),
      userId: Math.floor(Number(uid) / 100000),
      user,
      name,
      state,
      rssKb: Number(rss),
      cpuPercent: cpu?.get(Number(pid)) ?? null,
      packageName,
      match: how,
    })
  }
  return processes
}
