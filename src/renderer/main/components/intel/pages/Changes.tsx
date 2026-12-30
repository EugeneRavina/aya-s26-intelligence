// What is different from an earlier scan
import { observer } from 'mobx-react-lite'
import { useState } from 'react'
import scans from '../../../store/scan'
import { showApps } from '../openApp'
import useComparison from '../useComparison'
import { AppLabel, Page, Stat, when } from '../parts'
import Style from '../Ui.module.scss'

export default observer(function Changes() {
  const { snapshot, earlier } = scans
  const [wanted, setWanted] = useState('')
  const baseline = earlier.some((s) => s.id === wanted)
    ? wanted
    : (earlier[0]?.id ?? '')
  const comparison = useComparison(baseline)
  const info = snapshot?.appInfo ?? {}

  return (
    <Page title="What changed" subtitle="Compared with an earlier scan">
      {!baseline ? (
        <p>There is no earlier scan of this phone to compare with.</p>
      ) : (
        <>
          <label className={Style.headerActions}>
            Compare with
            <select
              className={Style.select}
              value={baseline}
              onChange={(e) => setWanted(e.target.value)}
            >
              {earlier.map((s) => (
                <option key={s.id} value={s.id}>
                  {when(s.startedAt)}
                </option>
              ))}
            </select>
          </label>
          {!comparison ? (
            <p>Comparing…</p>
          ) : (
            <>
              <div className={Style.row}>
                {comparison.sections.map((section) => (
                  <Stat
                    key={section.id}
                    label={section.title}
                    value={section.items?.length ?? '—'}
                    detail={!section.items && 'Cannot compare'}
                  />
                ))}
              </div>
              <section className={Style.card}>
                <h2>In detail</h2>
                {comparison.sections.every((s) => !s.items?.length) && (
                  <p>Nothing has changed.</p>
                )}
                {comparison.sections
                  .filter((s) => s.items?.length)
                  .map((section) => (
                    <div key={section.id}>
                      <h3>{section.title}</h3>
                      {section.note && (
                        <p className={`${Style.muted} ${Style.small}`}>
                          {section.note}
                        </p>
                      )}
                      {section.items!.map((item, i) => (
                        <button
                          key={i}
                          className={Style.listRow}
                          onClick={() => showApps('all', item.packageName)}
                        >
                          <span className={`${Style.name} ${Style.grow}`}>
                            <AppLabel
                              name={
                                info[item.packageName]?.label ??
                                item.packageName
                              }
                              packageName={item.packageName}
                              icon={info[item.packageName]?.icon ?? null}
                            />
                          </span>
                          <span className={`${Style.grow} ${Style.muted}`}>
                            {item.detail}
                          </span>
                        </button>
                      ))}
                    </div>
                  ))}
                <p className={`${Style.muted} ${Style.small}`}>
                  These change from minute to minute:{' '}
                  {comparison.context
                    .map(
                      (c) =>
                        `${c.name} ${c.before ?? 'not available'} → ${c.after ?? 'not available'}`
                    )
                    .join(', ')}
                </p>
              </section>
            </>
          )}
        </>
      )}
    </Page>
  )
})
