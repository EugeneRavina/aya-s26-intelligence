// The parts of a scan that are kept for comparison. Null means the phone did
// not provide it, and such things are never reported as changes.

export interface IHistoryApp {
  packageName: string
  versionCode: string
  versionName: string | null
  installer: string | null
  disabled: boolean | null
  // Names of the granted permissions
  permissions: string[] | null
}

export interface IHistoryService {
  userId: number
  component: string
  packageName: string
}

export interface IHistoryScan {
  id: string
  model: string | null
  startedAt: string
  apps: IHistoryApp[] | null
  services: IHistoryService[] | null
  accessibility: string[] | null
  notificationListeners: string[] | null
  processCount: number | null
  runningApps: number | null
}

export interface IChange {
  packageName: string
  detail: string
}

export interface ISection {
  id: string
  title: string
  // null: cannot be compared
  items: IChange[] | null
  note?: string
}

export interface IComparison {
  fromId: string
  toId: string
  sections: ISection[]
  // Figures that move from minute to minute, shown but not flagged
  context: { name: string; before: number | null; after: number | null }[]
}
