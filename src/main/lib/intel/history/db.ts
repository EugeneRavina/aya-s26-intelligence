// Scan history in SQLite. It is built from the saved scans and can be deleted
// at any time: it is rebuilt on the next comparison.
import { DatabaseSync } from 'node:sqlite'
import { serviceKey } from './compare.ts'
import type { IHistoryScan } from './types.ts'

// Raise this when the tables change, and the history is rebuilt
const schemaVersion = 1

const schema = `
  CREATE TABLE scans (
    id TEXT PRIMARY KEY, model TEXT, started_at TEXT,
    processes INTEGER, running_apps INTEGER,
    has_apps INTEGER, has_services INTEGER,
    has_accessibility INTEGER, has_listeners INTEGER
  );
  CREATE TABLE apps (
    scan TEXT REFERENCES scans ON DELETE CASCADE, package TEXT,
    version_code TEXT, version_name TEXT, installer TEXT,
    disabled INTEGER, has_permissions INTEGER
  );
  CREATE TABLE permissions (
    scan TEXT REFERENCES scans ON DELETE CASCADE, package TEXT, name TEXT
  );
  CREATE TABLE services (
    scan TEXT REFERENCES scans ON DELETE CASCADE, user_id INTEGER,
    component TEXT, package TEXT
  );
  CREATE TABLE special (
    scan TEXT REFERENCES scans ON DELETE CASCADE, kind TEXT, component TEXT
  );
  CREATE INDEX apps_scan ON apps (scan);
  CREATE INDEX permissions_scan ON permissions (scan);
  CREATE INDEX services_scan ON services (scan);
  CREATE INDEX special_scan ON special (scan);
`

export function openHistory(file: string) {
  const db = new DatabaseSync(file)
  // secure_delete: a deleted scan should not linger inside the file
  db.exec('PRAGMA foreign_keys = ON; PRAGMA secure_delete = ON')

  const current = db.prepare('PRAGMA user_version').get() as any
  if (current.user_version !== schemaVersion) {
    for (const table of [
      'apps',
      'permissions',
      'services',
      'special',
      'scans',
    ]) {
      db.exec(`DROP TABLE IF EXISTS ${table}`)
    }
    db.exec(schema)
    db.exec(`PRAGMA user_version = ${schemaVersion}`)
  }

  const all = (sql: string, ...params: string[]) =>
    db.prepare(sql).all(...params) as any[]
  const flag = (value: boolean | null) => (value === null ? null : +value)

  function remove(id: string) {
    db.prepare('DELETE FROM scans WHERE id = ?').run(id)
  }

  // Replaces any earlier copy of the same scan
  function add(scan: IHistoryScan) {
    const { id } = scan
    db.exec('BEGIN')
    try {
      remove(id)
      db.prepare('INSERT INTO scans VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
        id,
        scan.model,
        scan.startedAt,
        scan.processCount,
        scan.runningApps,
        +!!scan.apps,
        +!!scan.services,
        +!!scan.accessibility,
        +!!scan.notificationListeners
      )

      const app = db.prepare('INSERT INTO apps VALUES (?, ?, ?, ?, ?, ?, ?)')
      const permission = db.prepare('INSERT INTO permissions VALUES (?, ?, ?)')
      for (const a of scan.apps ?? []) {
        app.run(
          id,
          a.packageName,
          a.versionCode,
          a.versionName,
          a.installer,
          flag(a.disabled),
          +!!a.permissions
        )
        for (const name of a.permissions ?? []) {
          permission.run(id, a.packageName, name)
        }
      }

      const service = db.prepare('INSERT INTO services VALUES (?, ?, ?, ?)')
      for (const s of scan.services ?? []) {
        service.run(id, s.userId, s.component, s.packageName)
      }

      const special = db.prepare('INSERT INTO special VALUES (?, ?, ?)')
      for (const component of scan.accessibility ?? []) {
        special.run(id, 'accessibility', component)
      }
      for (const component of scan.notificationListeners ?? []) {
        special.run(id, 'listener', component)
      }
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }

  function read(id: string): IHistoryScan | null {
    const [scan] = all('SELECT * FROM scans WHERE id = ?', id)
    if (!scan) return null

    const granted = new Map<string, string[]>()
    for (const p of all('SELECT * FROM permissions WHERE scan = ?', id)) {
      const list = granted.get(p.package)
      if (list) list.push(p.name)
      else granted.set(p.package, [p.name])
    }
    const special = all('SELECT * FROM special WHERE scan = ?', id)
    const components = (kind: string) =>
      special.filter((s) => s.kind === kind).map((s) => s.component)

    return {
      id,
      model: scan.model,
      startedAt: scan.started_at,
      processCount: scan.processes,
      runningApps: scan.running_apps,
      apps: scan.has_apps
        ? all('SELECT * FROM apps WHERE scan = ?', id).map((a) => ({
            packageName: a.package,
            versionCode: a.version_code,
            versionName: a.version_name,
            installer: a.installer,
            disabled: a.disabled === null ? null : !!a.disabled,
            permissions: a.has_permissions
              ? (granted.get(a.package) ?? [])
              : null,
          }))
        : null,
      services: scan.has_services
        ? all('SELECT * FROM services WHERE scan = ?', id).map((s) => ({
            userId: s.user_id,
            component: s.component,
            packageName: s.package,
          }))
        : null,
      accessibility: scan.has_accessibility
        ? components('accessibility')
        : null,
      notificationListeners: scan.has_listeners ? components('listener') : null,
    }
  }

  // Services of every scan of this phone that is older than the given time
  function servicesSeenBefore(model: string | null, startedAt: string) {
    const rows = db
      .prepare(
        `SELECT DISTINCT user_id, component FROM services
         JOIN scans ON scans.id = services.scan
         WHERE scans.model IS ? AND scans.started_at < ?`
      )
      .all(model, startedAt) as any[]
    return new Set(
      rows.map((r) => serviceKey({ userId: r.user_id, component: r.component }))
    )
  }

  return {
    ids: () => all('SELECT id FROM scans').map((s) => s.id as string),
    add,
    remove,
    read,
    servicesSeenBefore,
    close: () => db.close(),
  }
}
