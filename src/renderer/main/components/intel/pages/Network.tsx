// How much data each app sent and received
import { observer } from 'mobx-react-lite'
import { useState } from 'react'
import scans from '../../../store/scan'
import { formatBytes, networkColumns, networkRows } from '../usageRows'
import { AppLabel, Page, Stat, Track, when } from '../parts'
import Style from '../Ui.module.scss'

export default observer(function Network() {
  const { snapshot } = scans
  const [all, setAll] = useState(false)
  const [open, setOpen] = useState<number | null>(null)

  const network = snapshot?.network
  const rows = snapshot
    ? networkRows(snapshot, snapshot.appInfo).sort((a, b) => b.total - a.total)
    : []
  const sum = (key: 'wifiRx' | 'wifiTx' | 'mobileRx' | 'mobileTx') =>
    rows.reduce((total, r) => total + r[key], 0)
  const largest = rows[0]?.total || 1

  return (
    <Page
      title="Network"
      subtitle={
        network?.since
          ? `Data counted from ${when(network.since)}`
          : 'Data counted by the phone'
      }
    >
      {snapshot && !network ? (
        <p>The phone did not provide network figures.</p>
      ) : (
        <>
          <div className={Style.row}>
            <Stat
              label="Over Wi-Fi"
              value={formatBytes(sum('wifiRx') + sum('wifiTx'))}
              detail={`${formatBytes(sum('wifiRx'))} received, ${formatBytes(sum('wifiTx'))} sent`}
            />
            <Stat
              label="Over mobile data"
              value={formatBytes(sum('mobileRx') + sum('mobileTx'))}
              detail={`${formatBytes(sum('mobileRx'))} received, ${formatBytes(sum('mobileTx'))} sent`}
            />
            <Stat label="Apps that used data" value={rows.length} />
          </div>
          <section className={Style.card}>
            <div className={Style.cardHead}>
              <h2>Who used it</h2>
              <div className={Style.key}>
                <span>
                  <i style={{ background: 'var(--ai-primary)' }} />
                  Wi-Fi
                </span>
                <span>
                  <i style={{ background: 'var(--ai-mobile)' }} />
                  Mobile data
                </span>
              </div>
            </div>
            <div>
              {rows.slice(0, all ? rows.length : 15).map((r) => (
                <div key={r.uid}>
                  <button
                    className={Style.listRow}
                    aria-expanded={open === r.uid}
                    onClick={() => setOpen(open === r.uid ? null : r.uid)}
                  >
                    <span className={Style.name} style={{ flex: '0 0 250px' }}>
                      <AppLabel
                        name={r.name}
                        packageName={null}
                        icon={r.icon}
                      />
                    </span>
                    <span className={Style.grow}>
                      <Track
                        parts={[
                          ['', (r.wifiRx + r.wifiTx) / largest, 'Wi-Fi'],
                          [
                            'mobile',
                            (r.mobileRx + r.mobileTx) / largest,
                            'Mobile data',
                          ],
                          ['other', (r.otherRx + r.otherTx) / largest, 'Other'],
                        ]}
                      />
                    </span>
                    <span className={Style.figure}>{formatBytes(r.total)}</span>
                  </button>
                  {open === r.uid && (
                    <p className={`${Style.muted} ${Style.small}`}>
                      {networkColumns
                        .slice(2)
                        .map((c) => `${c.title} ${c.text!(r)}`)
                        .join(', ')}
                      {r.packages.length > 1 &&
                        `. Shared by: ${r.packages.join(', ')}`}
                    </p>
                  )}
                </div>
              ))}
            </div>
            {rows.length > 15 && (
              <button className={Style.link} onClick={() => setAll(!all)}>
                {all ? 'Show the top 15' : `Show all ${rows.length}`}
              </button>
            )}
            <p className={`${Style.muted} ${Style.small}`}>
              Only the amount of data is counted. What was sent is never read.
            </p>
          </section>
        </>
      )}
    </Page>
  )
})
