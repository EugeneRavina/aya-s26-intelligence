// What changed between an older and a newer scan of the same phone
import type {
  IChange,
  IComparison,
  IHistoryApp,
  IHistoryScan,
  ISection,
} from './types.ts'

export const serviceKey = (s: { userId: number; component: string }) =>
  `${s.userId} ${s.component}`

const version = (app: IHistoryApp) => app.versionName ?? app.versionCode
const short = (permission: string) =>
  permission.replace(/^android\.permission\./, '')
const sorted = (items: IChange[]) =>
  items.sort(
    (a, b) =>
      a.packageName.localeCompare(b.packageName) ||
      a.detail.localeCompare(b.detail)
  )

function appSections(from: IHistoryScan, to: IHistoryScan): ISection[] {
  const titles = [
    ['installed', 'Newly installed'],
    ['removed', 'Removed'],
    ['updated', 'Updated'],
    ['state', 'Enabled or disabled'],
    ['granted', 'Permissions newly granted'],
    ['revoked', 'Permissions no longer granted'],
  ]
  if (!from.apps || !to.apps) {
    return titles.map(([id, title]) => ({ id, title, items: null }))
  }

  const found: Record<string, IChange[]> = {}
  for (const [id] of titles) found[id] = []
  const add = (id: string, app: IHistoryApp, detail: string) =>
    found[id].push({ packageName: app.packageName, detail })

  const before = new Map(from.apps.map((a) => [a.packageName, a]))
  const after = new Set(to.apps.map((a) => a.packageName))
  let unreported = 0

  for (const app of from.apps) {
    if (!after.has(app.packageName)) {
      add('removed', app, `Version ${version(app)}`)
    }
  }

  for (const app of to.apps) {
    const old = before.get(app.packageName)
    if (!old) {
      const count = app.permissions
        ? `, ${app.permissions.length} permissions granted`
        : ''
      const installer = app.installer ? `, from ${app.installer}` : ''
      add('installed', app, `Version ${version(app)}${count}${installer}`)
      continue
    }

    if (old.versionCode !== app.versionCode) {
      add(
        'updated',
        app,
        version(old) === version(app)
          ? `Build ${old.versionCode} → ${app.versionCode}`
          : `${version(old)} → ${version(app)}`
      )
    }

    if (
      old.disabled !== null &&
      app.disabled !== null &&
      old.disabled !== app.disabled
    ) {
      add('state', app, app.disabled ? 'Now disabled' : 'Now enabled')
    }

    if (!old.permissions || !app.permissions) {
      unreported++
      continue
    }
    const had = new Set(old.permissions)
    const has = new Set(app.permissions)
    const granted = app.permissions.filter((p) => !had.has(p))
    const revoked = old.permissions.filter((p) => !has.has(p))
    if (granted.length) {
      add('granted', app, granted.map(short).sort().join(', '))
    }
    if (revoked.length) {
      add('revoked', app, revoked.map(short).sort().join(', '))
    }
  }

  const note = unreported
    ? `Not compared for ${unreported} ${unreported === 1 ? 'app' : 'apps'}: Android did not report their permissions`
    : undefined

  return titles.map(([id, title]) => ({
    id,
    title,
    items: sorted(found[id]),
    note: id === 'granted' || id === 'revoked' ? note : undefined,
  }))
}

// Accessibility and notification access, given as "package/class"
function accessSection(
  id: string,
  title: string,
  before: string[] | null,
  after: string[] | null
): ISection {
  if (!before || !after) return { id, title, items: null }

  const item = (component: string, action: string) => {
    const [packageName, name = ''] = component.split('/')
    return { packageName, detail: `${action}: ${name}` }
  }
  return {
    id,
    title,
    items: sorted([
      ...after
        .filter((c) => !before.includes(c))
        .map((c) => item(c, 'Turned on')),
      ...before
        .filter((c) => !after.includes(c))
        .map((c) => item(c, 'Turned off')),
    ]),
  }
}

// "seen" holds the services of every earlier scan of this phone
function serviceSection(
  from: IHistoryScan,
  to: IHistoryScan,
  seen: Set<string>
): ISection {
  const id = 'services'
  const title = 'Services never seen before'
  if (!from.services || !to.services) return { id, title, items: null }

  const old = new Set(from.services.map(serviceKey))
  const fresh = new Map(
    to.services
      .filter((s) => !old.has(serviceKey(s)) && !seen.has(serviceKey(s)))
      .map((s) => [serviceKey(s), s])
  )
  return {
    id,
    title,
    items: sorted(
      [...fresh.values()].map((s) => ({
        packageName: s.packageName,
        detail:
          s.component.split('/')[1] +
          (s.userId ? ` (profile ${s.userId})` : ''),
      }))
    ),
    note: 'A scan only sees services that are running, so some may simply not have run during earlier scans',
  }
}

export function compareScans(
  from: IHistoryScan,
  to: IHistoryScan,
  seenServices: Set<string>
): IComparison {
  return {
    fromId: from.id,
    toId: to.id,
    sections: [
      ...appSections(from, to),
      accessSection(
        'accessibility',
        'Accessibility access',
        from.accessibility,
        to.accessibility
      ),
      accessSection(
        'notifications',
        'Notification access',
        from.notificationListeners,
        to.notificationListeners
      ),
      serviceSection(from, to, seenServices),
    ],
    context: [
      {
        name: 'Processes',
        before: from.processCount,
        after: to.processCount,
      },
      {
        name: 'Apps with a running process',
        before: from.runningApps,
        after: to.runningApps,
      },
      {
        name: 'Running services',
        before: from.services?.length ?? null,
        after: to.services?.length ?? null,
      },
    ],
  }
}
