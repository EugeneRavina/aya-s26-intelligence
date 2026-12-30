// Which apps are allowed to reach what
import { observer } from 'mobx-react-lite'
import scans from '../../../store/scan'
import { showApps } from '../openApp'
import { accessGroups, hasAccess } from '../rows'
import { appSource } from '../identify'
import { accessRows } from '../usageRows'
import { AppLabel, Page } from '../parts'
import Style from '../Ui.module.scss'

interface IHolder {
  packageName: string
  name: string
  icon: string | null
  detail: string
  state: string
}

const special = ['Accessibility', 'Reads notifications']
const title = (name: string) => (name === 'SMS' ? 'Text messages' : name)

export default observer(function Permissions() {
  const { snapshot, apps, access } = scans

  const specials = snapshot ? accessRows(snapshot, snapshot.appInfo) : null
  const read = {
    Accessibility: !!snapshot?.specialAccess.accessibility,
    'Reads notifications': !!snapshot?.specialAccess.notificationListeners,
  }

  // null: the phone did not say
  const holders = (name: string): IHolder[] | null => {
    if (special.includes(name)) {
      if (!read[name]) return null
      return (specials ?? [])
        .filter((row) => row.access === name)
        .map((row) => ({
          packageName: row.packageName,
          name: row.label ?? row.packageName,
          icon: row.icon,
          detail: row.component,
          state: 'Turned on',
        }))
    }
    if (!apps) return null
    return apps
      .filter((a) => hasAccess(a, name))
      .map((a) => ({
        packageName: a.packageName,
        name: a.label ?? a.packageName,
        icon: a.icon,
        detail: appSource(a),
        state: 'Allowed',
      }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }

  const chosen = holders(access)
  const unreported = apps?.filter((a) => !a.permissions).length ?? 0

  return (
    <Page
      title="Permissions"
      subtitle="What your apps are allowed to reach. Pick one to see which apps."
    >
      <div className={Style.tiles}>
        {[...Object.keys(accessGroups), ...special].map((name) => {
          const found = holders(name)
          return (
            <button
              key={name}
              className={`${Style.tile} ${access === name ? Style.on : ''}`}
              aria-pressed={access === name}
              onClick={() => (scans.access = name)}
            >
              <strong>
                {found ? new Set(found.map((h) => h.packageName)).size : '—'}
              </strong>
              {title(name)}
            </button>
          )
        })}
      </div>
      <section className={Style.card}>
        <h2>{title(access)}</h2>
        <p className={Style.muted}>
          Allowed means an app can use it. It does not show that it has.
        </p>
        <div>
          {chosen === null ? (
            <p>The phone did not provide this.</p>
          ) : !chosen.length ? (
            <p>No app has this.</p>
          ) : (
            chosen.map((h, i) => (
              <button
                key={i}
                className={Style.listRow}
                onClick={() => showApps('all', h.packageName)}
              >
                <span className={`${Style.name} ${Style.grow}`}>
                  <AppLabel
                    name={h.name}
                    packageName={h.packageName}
                    icon={h.icon}
                  />
                </span>
                <span className={`${Style.grow} ${Style.muted}`}>
                  {h.detail}
                </span>
                <span className={`${Style.chip} ${Style.unknown}`}>
                  {h.state}
                </span>
              </button>
            ))
          )}
        </div>
        {!special.includes(access) && unreported > 0 && (
          <p className={`${Style.muted} ${Style.small}`}>
            {unreported} apps do not report their permissions, so this list can
            be short.
          </p>
        )}
      </section>
    </Page>
  )
})
