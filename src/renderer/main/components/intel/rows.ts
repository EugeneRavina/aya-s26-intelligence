// Turns a scan snapshot into table rows. A null value means the phone did not
// provide it, and is shown differently from zero or "none".
import type {
  IApp,
  IAppInfo,
  IProcess,
  IService,
  ISnapshot,
} from '../../../../main/lib/intel/types.ts'
import { appSource, identify } from './identify.ts'
import type { IResearch } from '../../../../main/lib/intel/research/types.ts'

// The name and icon of the app a row belongs to, when known
export interface INamed {
  label: string | null
  icon: string | null
}

export type IProcessRow = IProcess & INamed
export type IServiceRow = IService & INamed

export type AppKind = 'phone' | 'identified' | 'unknown'

export interface IAppRow extends IApp, INamed {
  identity: string
  verified: boolean
  // Which group the app is counted in
  kind: AppKind
  granted: number | null
  running: number | null
  serviceCount: number | null
  memoryKb: number | null
}

export interface IColumn<T> {
  id: string
  title: string
  // Used for sorting
  value: (row: T) => string | number | null
  // Shown in the cell, when different from the value
  text?: (row: T) => string
  numeric?: boolean
  // Draws a bar in proportion to the largest value shown
  bar?: boolean
  // For a cell that names an app: its icon, and the package shown beside it
  app?: (row: T) => { icon: string | null; packageName: string | null }
}

export const accessGroups: Record<string, string[]> = {
  Camera: ['CAMERA'],
  Microphone: ['RECORD_AUDIO'],
  Location: ['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION'],
  Contacts: ['READ_CONTACTS', 'WRITE_CONTACTS'],
  SMS: ['READ_SMS', 'RECEIVE_SMS', 'SEND_SMS'],
}

export function hasAccess(app: IApp, group: string) {
  const names = accessGroups[group].map((n) => `android.permission.${n}`)
  return !!app.permissions?.some((p) => p.granted && names.includes(p.name))
}

type AppInfo = Record<string, IAppInfo>

function named(info: AppInfo, packageName: string | null): INamed {
  const known =
    packageName !== null && Object.hasOwn(info, packageName)
      ? info[packageName]
      : null
  return { label: known?.label ?? null, icon: known?.icon ?? null }
}

export const processRows = (
  snapshot: ISnapshot,
  info: AppInfo = {}
): IProcessRow[] =>
  (snapshot.processes ?? []).map((p) => ({
    ...p,
    ...named(info, p.packageName),
  }))

export const serviceRows = (
  snapshot: ISnapshot,
  info: AppInfo = {}
): IServiceRow[] =>
  (snapshot.services ?? []).map((s) => ({
    ...s,
    ...named(info, s.packageName),
  }))

export function appRows(
  snapshot: ISnapshot,
  info: AppInfo = {},
  research: Record<string, IResearch> = {}
): IAppRow[] | null {
  const { apps, processes, services, scannedUser } = snapshot
  if (!apps) return null

  return apps.map((app) => {
    // The app list covers one profile, so count only that profile
    const own = processes?.filter(
      (p) => p.packageName === app.packageName && p.userId === scannedUser
    )
    const identity = identify(
      app,
      Object.hasOwn(research, app.packageName)
        ? research[app.packageName]
        : undefined
    )
    return {
      ...app,
      ...named(info, app.packageName),
      identity: identity.summary,
      verified: identity.verified,
      kind: app.system ? 'phone' : identity.verified ? 'identified' : 'unknown',
      granted: app.permissions
        ? app.permissions.filter((p) => p.granted).length
        : null,
      running: own ? own.length : null,
      serviceCount: services
        ? services.filter(
            (s) => s.packageName === app.packageName && s.userId === scannedUser
          ).length
        : null,
      // Shared memory is counted in every process that uses it
      memoryKb: own?.length ? own.reduce((sum, p) => sum + p.rssKb, 0) : null,
    }
  })
}

export function formatKb(kb: number | null) {
  if (kb === null) return '—'
  if (kb < 1024) return `${kb} KB`
  if (kb < 1024 * 1024) return `${(kb / 1024).toFixed(1)} MB`
  return `${(kb / 1024 / 1024).toFixed(2)} GB`
}

const yesNo = (value: boolean | null, yes: string, no: string) =>
  value === null ? 'Not available' : value ? yes : no

const count = (value: number | null, missing = 'Not available') =>
  value === null ? missing : String(value)

const states: Record<string, string> = {
  R: 'Running',
  S: 'Sleeping',
  D: 'Waiting',
  T: 'Stopped',
  Z: 'Zombie',
  I: 'Idle',
}

export const appColumns: IColumn<IAppRow>[] = [
  {
    id: 'app',
    title: 'App',
    value: (a) => a.label ?? a.packageName,
    app: (a) => a,
  },
  { id: 'source', title: 'Source', value: (a) => appSource(a) },
  { id: 'identity', title: 'Identity', value: (a) => a.identity },
  {
    id: 'granted',
    title: 'Permissions',
    value: (a) => a.granted,
    text: (a) => count(a.granted, 'Not reported'),
    numeric: true,
  },
  {
    id: 'running',
    title: 'Processes',
    value: (a) => a.running,
    text: (a) => count(a.running),
    numeric: true,
  },
  {
    id: 'services',
    title: 'Services',
    value: (a) => a.serviceCount,
    text: (a) => count(a.serviceCount),
    numeric: true,
  },
  {
    id: 'memory',
    title: 'Memory (RSS)',
    value: (a) => a.memoryKb,
    text: (a) => formatKb(a.memoryKb),
    numeric: true,
    bar: true,
  },
  {
    id: 'disabled',
    title: 'State',
    value: (a) => yesNo(a.disabled, 'Disabled', 'Enabled'),
  },
  {
    id: 'versionName',
    title: 'Version',
    value: (a) => a.versionName,
    text: (a) => a.versionName ?? 'Not available',
  },
  {
    id: 'installer',
    title: 'Installer',
    value: (a) => a.installer,
    text: (a) => a.installer ?? 'Not recorded',
  },
]

export const processColumns: IColumn<IProcessRow>[] = [
  { id: 'name', title: 'Process', value: (p) => p.name },
  {
    id: 'app',
    title: 'App',
    value: (p) => p.label ?? p.packageName,
    text: (p) => p.label ?? p.packageName ?? '—',
    app: (p) => p,
  },
  { id: 'pid', title: 'PID', value: (p) => p.pid, numeric: true },
  {
    id: 'cpu',
    title: 'CPU %',
    value: (p) => p.cpuPercent,
    text: (p) => (p.cpuPercent === null ? '—' : p.cpuPercent.toFixed(1)),
    numeric: true,
  },
  {
    id: 'memory',
    title: 'Memory (RSS)',
    value: (p) => p.rssKb,
    text: (p) => formatKb(p.rssKb),
    numeric: true,
    bar: true,
  },
  { id: 'state', title: 'State', value: (p) => states[p.state] ?? p.state },
  { id: 'user', title: 'User', value: (p) => p.user },
  { id: 'userId', title: 'Profile', value: (p) => p.userId, numeric: true },
]

export const serviceColumns: IColumn<IServiceRow>[] = [
  { id: 'component', title: 'Service', value: (s) => s.component },
  {
    id: 'app',
    title: 'App',
    value: (s) => s.label ?? s.packageName,
    app: (s) => s,
  },
  {
    id: 'process',
    title: 'Process',
    value: (s) => s.processName,
    text: (s) => s.processName ?? 'Not available',
  },
  { id: 'running', title: 'Running', value: (s) => (s.running ? 'Yes' : 'No') },
  {
    id: 'started',
    title: 'Start requested',
    value: (s) => (s.startRequested ? 'Yes' : 'No'),
  },
  { id: 'userId', title: 'Profile', value: (s) => s.userId, numeric: true },
]

export const cellText = <T>(column: IColumn<T>, row: T) =>
  column.text ? column.text(row) : String(column.value(row) ?? '')

// A named app can still be found by its package name
const searchText = <T>(column: IColumn<T>, row: T) =>
  `${cellText(column, row)} ${column.app?.(row).packageName ?? ''}`

export function searchRows<T>(rows: T[], columns: IColumn<T>[], query: string) {
  const needle = query.trim().toLowerCase()
  if (!needle) return rows
  return rows.filter((row) =>
    columns.some((c) => searchText(c, row).toLowerCase().includes(needle))
  )
}

// Rows without a value go last in either direction
export function sortRows<T>(
  rows: T[],
  column: IColumn<T>,
  descending: boolean
) {
  return [...rows].sort((a, b) => {
    const x = column.value(a)
    const y = column.value(b)
    if (x === null || y === null) {
      return x === y ? 0 : x === null ? 1 : -1
    }
    const order =
      typeof x === 'number' && typeof y === 'number'
        ? x - y
        : String(x).localeCompare(String(y))
    return descending ? -order : order
  })
}
