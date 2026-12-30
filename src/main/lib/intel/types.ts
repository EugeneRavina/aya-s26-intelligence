// A null value means "not available from this device", never zero or none.

export type Status = 'ok' | 'empty' | 'unavailable'

export interface IItem {
  command: string
  status: Status
  note?: string
  file: string
  bytes: number
  lines: number
  // Lines dropped because they belong to an excluded profile
  removedLines: number
}

export interface IUser {
  id: number
  name: string
}

export interface IPermission {
  name: string
  granted: boolean
  kind: 'install' | 'runtime'
}

export interface IPackageDetail {
  versionName: string | null
  targetSdk: number | null
  firstInstalled: string | null
  lastUpdated: string | null
  permissions: IPermission[] | null
}

export interface IListedPackage {
  packageName: string
  apkPath: string
  versionCode: number
  installer: string | null
  uid: number
}

export interface IApp extends IListedPackage, IPackageDetail {
  system: boolean | null
  disabled: boolean | null
}

export interface IProcess {
  pid: number
  ppid: number
  uid: number
  userId: number
  user: string
  name: string
  state: string
  rssKb: number
  cpuPercent: number | null
  packageName: string | null
  // How the process was linked to the package
  match: 'name' | 'uid' | null
}

export interface IService {
  component: string
  packageName: string
  processName: string | null
  userId: number
  pid: number | null
  running: boolean
  startRequested: boolean
  permission: string | null
  // Android's service dump has no reliable marker for this
  foreground: null
}

export interface ICheck {
  name: string
  raw: number
  parsed: number
}

export interface ISnapshot {
  schema: 1
  startedAt: string
  finishedAt: string
  device: Record<string, string | null>
  scannedUser: number
  excludedProfiles: number[]
  profilesMissingFromAppInventory: number[]
  // Apps found only in excluded profiles, whose names were removed
  hiddenApps: number | null
  items: Record<string, IItem>
  apps: IApp[] | null
  processes: IProcess[] | null
  services: IService[] | null
  specialAccess: {
    accessibility: string[] | null
    notificationListeners: string[] | null
  }
  checks: ICheck[]
  // Not in scans saved before these were read
  battery?: IBatteryUse | null
  batteryState?: IBatteryState | null
  network?: INetworkUse | null
  memory?: IMemory | null
}

export interface IMemory {
  totalKb: number
  availableKb: number | null
}

export interface IScanInfo {
  id: string
  startedAt: string
  model: string | null
  androidVersion: string | null
}

export interface IAppInfo {
  label: string
  // A data URL
  icon: string | null
}

// A saved scan together with what is known about its apps' names
export type IScanView = ISnapshot & { appInfo: Record<string, IAppInfo> }

export interface IScanProgress {
  step: 'data' | 'names'
  done: number
  total: number
}

export interface IBatteryUse {
  // When the phone was last charged, in the phone's local time
  since: string | null
  onBattery: string | null
  capacityMah: number | null
  drainMah: number | null
  // Android's estimates, per user ID
  apps: { uid: number; mah: number; parts: Record<string, number> }[]
}

export interface IBatteryState {
  level: number | null
  temperatureC: number | null
}

export interface INetworkUse {
  // Start of the earliest block counted
  since: string | null
  blocks: number
  apps: {
    uid: number
    wifiRx: number
    wifiTx: number
    mobileRx: number
    mobileTx: number
    otherRx: number
    otherTx: number
  }[]
}
