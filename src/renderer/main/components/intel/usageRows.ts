// Rows for the battery, network and access views. Android counts battery and
// network use per user ID, which one app or several may share.
import type { IAppInfo, ISnapshot } from '../../../../main/lib/intel/types.ts'
import { formatKb, type IColumn, type INamed } from './rows.ts'

export interface IOwner extends INamed {
  uid: number
  name: string
  // Set only when the user ID belongs to a single app
  packageName: string | null
  packages: string[]
}

export type IBatteryRow = IOwner & {
  mah: number
  parts: Record<string, number>
}

export type INetworkRow = IOwner & {
  total: number
  wifiRx: number
  wifiTx: number
  mobileRx: number
  mobileTx: number
  otherRx: number
  otherTx: number
}

export interface IAccessRow extends INamed {
  packageName: string
  access: string
  component: string
}

const systemIds: Record<number, string> = {
  [-5]: 'Removed apps',
  [-4]: 'Tethering and hotspot',
  0: 'Android kernel and root',
  1000: 'Android system',
  1001: 'Phone and mobile radio',
  1013: 'Media server',
  1051: 'DNS lookups',
  1073: 'Network services',
}

export function findOwner(snapshot: ISnapshot, info: Record<string, IAppInfo>) {
  const byAppId = new Map<number, string[]>()
  for (const { uid, packageName } of snapshot.apps ?? []) {
    const appId = uid % 100000
    byAppId.set(appId, [...(byAppId.get(appId) ?? []), packageName])
  }

  return (uid: number): IOwner => {
    const profile = uid > 0 ? Math.floor(uid / 100000) : 0
    const appId = uid % 100000
    const packages = appId > 0 ? (byAppId.get(appId) ?? []) : []
    const owner: IOwner = {
      uid,
      name: '',
      packageName: null,
      packages,
      label: null,
      icon: null,
    }

    if (appId < 10000 && Object.hasOwn(systemIds, appId)) {
      owner.name = systemIds[appId]
    } else if (packages.length === 1) {
      const known = Object.hasOwn(info, packages[0]) ? info[packages[0]] : null
      owner.packageName = packages[0]
      owner.label = known?.label ?? null
      owner.icon = known?.icon ?? null
      owner.name = owner.label ?? packages[0]
    } else if (packages.length > 1) {
      owner.name = `${packages.length} apps sharing user ID ${appId}`
    } else if (appId >= 99000) {
      owner.name = `Isolated process ${appId}`
    } else if (appId >= 10000) {
      owner.name = `App not in the list (user ID ${appId})`
    } else {
      owner.name = `System user ID ${appId}`
    }
    if (profile > 0) owner.name += ` (profile ${profile})`
    return owner
  }
}

export const batteryRows = (
  snapshot: ISnapshot,
  info: Record<string, IAppInfo>
): IBatteryRow[] => {
  const owner = findOwner(snapshot, info)
  return (snapshot.battery?.apps ?? []).map((a) => ({
    ...owner(a.uid),
    mah: a.mah,
    parts: a.parts,
  }))
}

export const networkRows = (
  snapshot: ISnapshot,
  info: Record<string, IAppInfo>
): INetworkRow[] => {
  const owner = findOwner(snapshot, info)
  return (snapshot.network?.apps ?? []).map((a) => ({
    ...owner(a.uid),
    ...a,
    total:
      a.wifiRx + a.wifiTx + a.mobileRx + a.mobileTx + a.otherRx + a.otherTx,
  }))
}

// null when neither list could be read
export function accessRows(
  snapshot: ISnapshot,
  info: Record<string, IAppInfo>
): IAccessRow[] | null {
  const { accessibility, notificationListeners } = snapshot.specialAccess
  if (!accessibility && !notificationListeners) return null

  const rows = (access: string, components: string[] | null) =>
    (components ?? []).map((component) => {
      const [packageName, name = ''] = component.split('/')
      const known = Object.hasOwn(info, packageName) ? info[packageName] : null
      return {
        packageName,
        access,
        component: name,
        label: known?.label ?? null,
        icon: known?.icon ?? null,
      }
    })
  return [
    ...rows('Accessibility', accessibility),
    ...rows('Reads notifications', notificationListeners),
  ]
}

export function formatBytes(bytes: number) {
  return bytes < 1024 ? `${bytes} B` : formatKb(Math.round(bytes / 1024))
}

const formatMah = (mah: number | undefined) =>
  mah === undefined ? '—' : mah < 0.1 && mah > 0 ? '< 0.1' : mah.toFixed(1)

const ownerColumn = <T extends IOwner>(): IColumn<T> => ({
  id: 'app',
  title: 'App',
  value: (row) => row.name,
  app: (row) => row,
})

const part = (id: string, title: string): IColumn<IBatteryRow> => ({
  id,
  title,
  value: (row) => row.parts[id] ?? null,
  text: (row) => formatMah(row.parts[id]),
  numeric: true,
})

const bytes = (
  id: 'total' | 'wifiRx' | 'wifiTx' | 'mobileRx' | 'mobileTx',
  title: string
): IColumn<INetworkRow> => ({
  id,
  title,
  value: (row) => row[id],
  text: (row) => formatBytes(row[id]),
  numeric: true,
})

export const batteryColumns: IColumn<IBatteryRow>[] = [
  ownerColumn<IBatteryRow>(),
  {
    id: 'mah',
    title: 'Used (mAh)',
    value: (row) => row.mah,
    text: (row) => formatMah(row.mah),
    numeric: true,
    bar: true,
  },
  part('cpu', 'CPU'),
  part('screen', 'Screen'),
  part('mobile_radio', 'Mobile radio'),
  part('wifi', 'Wi-Fi'),
  part('wakelock', 'Kept awake'),
]

export const networkColumns: IColumn<INetworkRow>[] = [
  ownerColumn<INetworkRow>(),
  { ...bytes('total', 'Total'), bar: true },
  bytes('wifiRx', 'Wi-Fi received'),
  bytes('wifiTx', 'Wi-Fi sent'),
  bytes('mobileRx', 'Mobile received'),
  bytes('mobileTx', 'Mobile sent'),
]

export const accessColumns: IColumn<IAccessRow>[] = [
  {
    id: 'app',
    title: 'App',
    value: (row) => row.label ?? row.packageName,
    app: (row) => row,
  },
  { id: 'access', title: 'Access', value: (row) => row.access },
  { id: 'component', title: 'Component', value: (row) => row.component },
]
