// The phone at a glance: what is known about its apps, and what changed
import { observer } from 'mobx-react-lite'
import { useState } from 'react'
import store from '../../../store'
import scans from '../../../store/scan'
import { showApps, showPermission } from '../openApp'
import { accessGroups, formatKb, hasAccess, type AppKind } from '../rows'
import { batteryRows, formatBytes, networkRows } from '../usageRows'
import { Bar, Page, when } from '../parts'
import useComparison from '../useComparison'
import Style from '../Ui.module.scss'

const kinds: [AppKind, string][] = [
  ['phone', 'came with the phone'],
  ['identified', 'identified'],
  ['unknown', 'not identified'],
]

export default observer(function Home() {
  const { snapshot, apps } = scans
  const [shown, setShown] = useState<AppKind | null>(null)

  const counts = { phone: 0, identified: 0, unknown: 0 }
  for (const app of apps ?? []) counts[app.kind]++

  return (
    <Page
      title="Your phone today"
      subtitle={
        snapshot &&
        `Scanned ${when(snapshot.startedAt)}.${
          snapshot.excludedProfiles.length ? ' Secure Folder was left out.' : ''
        }`
      }
    >
      {snapshot && (
        <>
          <div className={Style.row}>
            <section className={`${Style.card} ${Style.wide}`}>
              {apps ? (
                <>
                  <h2>
                    {counts.unknown
                      ? `${counts.unknown} of ${apps.length} apps are not identified yet`
                      : `All ${apps.length} apps are accounted for`}
                  </h2>
                  <p className={Style.muted}>
                    Not identified does not mean harmful. It means no source has
                    confirmed what the app is. Each square is one app.
                  </p>
                  <div
                    className={Style.census}
                    role="img"
                    aria-label={kinds
                      .map(([kind, label]) => `${counts[kind]} ${label}`)
                      .join(', ')}
                  >
                    {kinds.flatMap(([kind]) =>
                      apps
                        .filter((a) => a.kind === kind)
                        .map((a) => (
                          <span
                            key={a.packageName}
                            title={a.label ?? a.packageName}
                            className={`${Style.square} ${Style[kind]} ${
                              shown && shown !== kind ? Style.dim : ''
                            }`}
                          />
                        ))
                    )}
                  </div>
                  <div className={Style.legend}>
                    {kinds.map(([kind, label]) => (
                      <button
                        key={kind}
                        aria-pressed={shown === kind}
                        onClick={() => setShown(shown === kind ? null : kind)}
                      >
                        <span className={`${Style.square} ${Style[kind]}`} />
                        <strong>{counts[kind]}</strong>
                        {label}
                      </button>
                    ))}
                  </div>
                  {counts.unknown > 0 && (
                    <button
                      className={Style.link}
                      onClick={() => showApps('unknown')}
                    >
                      See the apps that are not identified
                    </button>
                  )}
                </>
              ) : (
                <p>The phone did not provide the list of apps.</p>
              )}
            </section>
            <Since />
          </div>
          <div className={Style.row}>
            <BatteryCard />
            <MemoryCard />
            <DataCard />
          </div>
          {apps && (
            <section className={Style.card}>
              <h2>Apps that are allowed to use your</h2>
              <div className={Style.tiles}>
                {Object.keys(accessGroups).map((name) => (
                  <button
                    key={name}
                    className={Style.tile}
                    onClick={() => showPermission(name)}
                  >
                    <strong>
                      {apps.filter((a) => hasAccess(a, name)).length}
                    </strong>
                    {name === 'SMS' ? 'Text messages' : name}
                  </button>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </Page>
  )
})

const Since = observer(function Since() {
  const baseline = scans.earlier[0]?.id ?? ''
  const comparison = useComparison(baseline)
  const info = scans.snapshot?.appInfo ?? {}
  const items =
    comparison?.sections.flatMap((s) =>
      (s.items ?? []).map((item) => ({ ...item, section: s.title }))
    ) ?? []

  return (
    <section className={`${Style.card} ${Style.narrow}`}>
      <h2>Since the scan before</h2>
      {!baseline ? (
        <p className={Style.muted}>
          This is the first scan of this phone. Changes show up after the next
          one.
        </p>
      ) : !comparison ? (
        <p className={Style.muted}>Comparing…</p>
      ) : !items.length ? (
        <p className={Style.muted}>Nothing has changed.</p>
      ) : (
        items.slice(0, 4).map((item, i) => (
          <div key={i} className={Style.listRow}>
            <div className={Style.grow}>
              <strong>
                {info[item.packageName]?.label ?? item.packageName}
              </strong>
              <div className={`${Style.muted} ${Style.small}`}>
                {item.section}: {item.detail}
              </div>
            </div>
          </div>
        ))
      )}
      {baseline && (
        <button
          className={Style.link}
          onClick={() => store.selectPanel('changes')}
        >
          {items.length > 4 ? `See all ${items.length} changes` : 'Open'}
        </button>
      )}
    </section>
  )
})

const BatteryCard = observer(function BatteryCard() {
  const snapshot = scans.snapshot!
  const state = snapshot.batteryState
  const rows = batteryRows(snapshot, snapshot.appInfo)
    .sort((a, b) => b.mah - a.mah)
    .slice(0, 3)

  return (
    <section className={`${Style.card} ${Style.narrow}`}>
      <div className={Style.cardHead}>
        <h2>Battery</h2>
        <span className={Style.muted}>
          {[
            state?.level != null && `${state.level}% left`,
            state?.temperatureC != null && `${state.temperatureC} °C`,
          ]
            .filter(Boolean)
            .join(', ')}
        </span>
      </div>
      {rows.length ? (
        rows.map((r) => (
          <Bar
            key={r.uid}
            label={r.name}
            share={r.mah / rows[0].mah}
            value={`${Math.round(r.mah)} mAh`}
          />
        ))
      ) : (
        <p className={Style.muted}>No battery figures in this scan.</p>
      )}
      <button
        className={Style.link}
        onClick={() => store.selectPanel('battery')}
      >
        Open battery
      </button>
    </section>
  )
})

const MemoryCard = observer(function MemoryCard() {
  const memory = scans.snapshot!.memory
  const used =
    memory?.availableKb != null ? memory.totalKb - memory.availableKb : null

  return (
    <section className={`${Style.card} ${Style.narrow}`}>
      <h2>Memory</h2>
      {memory && used !== null ? (
        <>
          <Bar
            label="In use"
            share={used / memory.totalKb}
            value={`${formatKb(used)} of ${formatKb(memory.totalKb)}`}
          />
          <p className={`${Style.muted} ${Style.small}`}>
            Android keeps recent apps in memory on purpose, so a full bar is not
            a fault.
          </p>
        </>
      ) : (
        <p className={Style.muted}>No memory figures in this scan.</p>
      )}
      <button
        className={Style.link}
        onClick={() => store.selectPanel('running')}
      >
        See what is running
      </button>
    </section>
  )
})

const DataCard = observer(function DataCard() {
  const snapshot = scans.snapshot!
  const rows = networkRows(snapshot, snapshot.appInfo)
    .sort((a, b) => b.total - a.total)
    .slice(0, 3)

  return (
    <section className={`${Style.card} ${Style.narrow}`}>
      <h2>Data used</h2>
      {rows.length ? (
        rows.map((r) => (
          <Bar
            key={r.uid}
            label={r.name}
            share={r.total / (rows[0].total || 1)}
            value={formatBytes(r.total)}
          />
        ))
      ) : (
        <p className={Style.muted}>No network figures in this scan.</p>
      )}
      <button
        className={Style.link}
        onClick={() => store.selectPanel('network')}
      >
        Open network
      </button>
    </section>
  )
})
