// What used the battery, as far as Android estimates it
import { observer } from 'mobx-react-lite'
import { useState } from 'react'
import scans from '../../../store/scan'
import { batteryRows } from '../usageRows'
import { AppLabel, Page, Stat, Track } from '../parts'
import Style from '../Ui.module.scss'

export default observer(function Battery() {
  const { snapshot } = scans
  const [all, setAll] = useState(false)
  const [open, setOpen] = useState<number | null>(null)

  const battery = snapshot?.battery
  const state = snapshot?.batteryState
  const rows = snapshot
    ? batteryRows(snapshot, snapshot.appInfo).sort((a, b) => b.mah - a.mah)
    : []
  const missing = 'Not available'

  return (
    <Page
      title="Battery"
      subtitle={
        battery?.since
          ? `Since the last charge, ${battery.since}`
          : 'Since the last charge'
      }
    >
      <div className={Style.row}>
        <Stat
          label="Charge at scan time"
          value={state?.level != null ? `${state.level}%` : missing}
        />
        <Stat
          label="Temperature"
          value={
            state?.temperatureC != null ? `${state.temperatureC} °C` : missing
          }
        />
        <Stat
          label="Used since charging"
          value={
            battery?.drainMah != null ? `${battery.drainMah} mAh` : missing
          }
          detail={battery?.onBattery && `${battery.onBattery} on battery`}
        />
        <Stat
          label="Battery capacity"
          value={
            battery?.capacityMah != null
              ? `${battery.capacityMah} mAh`
              : missing
          }
        />
      </div>
      <section className={Style.card}>
        <h2>What used it</h2>
        {!rows.length && <p>No per-app figures in this scan.</p>}
        <div>
          {rows.slice(0, all ? rows.length : 12).map((r) => (
            <div key={r.uid}>
              <button
                className={Style.listRow}
                aria-expanded={open === r.uid}
                onClick={() => setOpen(open === r.uid ? null : r.uid)}
              >
                <span className={Style.name} style={{ flex: '0 0 250px' }}>
                  <AppLabel name={r.name} packageName={null} icon={r.icon} />
                </span>
                <span className={Style.grow}>
                  <Track parts={[['', r.mah / (rows[0].mah || 1)]]} />
                </span>
                <span className={Style.figure}>{r.mah.toFixed(1)} mAh</span>
              </button>
              {open === r.uid && (
                <p className={`${Style.muted} ${Style.small}`}>
                  {Object.entries(r.parts)
                    .map(
                      ([name, mah]) => `${name.replace(/_/g, ' ')} ${mah} mAh`
                    )
                    .join(', ') || 'Android gives no breakdown for this one.'}
                  {r.packages.length > 1 &&
                    `. Shared by: ${r.packages.join(', ')}`}
                </p>
              )}
            </div>
          ))}
        </div>
        {rows.length > 12 && (
          <button className={Style.link} onClick={() => setAll(!all)}>
            {all ? 'Show the top 12' : `Show all ${rows.length}`}
          </button>
        )}
        <p className={`${Style.muted} ${Style.small}`}>
          High use alone is not a sign of a problem. These are Android’s
          estimates and do not add up to the total.
        </p>
      </section>
    </Page>
  )
})
