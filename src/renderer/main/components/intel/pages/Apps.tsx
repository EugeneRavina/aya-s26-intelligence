// Every app, with what it may use and what is known about it
import { observer } from 'mobx-react-lite'
import { useMemo, useState } from 'react'
import scans from '../../../store/scan'
import {
  accessGroups,
  appColumns,
  hasAccess,
  searchRows,
  sortRows,
  type IAppRow,
  type IColumn,
} from '../rows'
import { appSource } from '../identify'
import { AppDetails } from '../Details'
import Identity from '../Identity'
import { AppLabel, kindNames, KindChip, Page, Pills } from '../parts'
import Style from '../Ui.module.scss'

const filters: Record<string, [string, (app: IAppRow) => boolean]> = {
  all: ['All', () => true],
  installed: ['Installed by you', (a) => a.system === false],
  phone: [kindNames.phone, (a) => a.kind === 'phone'],
  unknown: [kindNames.unknown, (a) => a.kind === 'unknown'],
}

// null when the phone did not report the app's permissions
const allowed = (app: IAppRow) =>
  app.permissions
    ? Object.keys(accessGroups)
        .filter((name) => hasAccess(app, name))
        .join(', ') || 'None of these'
    : null

const columns: IColumn<IAppRow>[] = [
  { id: 'app', title: 'App', value: (a) => a.label ?? a.packageName },
  { id: 'source', title: 'Source', value: (a) => appSource(a) },
  { id: 'allowed', title: 'Allowed to use', value: allowed },
  { id: 'status', title: 'Status', value: (a) => kindNames[a.kind] },
]

export default observer(function Apps() {
  const { apps, snapshot, appFilter, selectedApp } = scans
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState({ id: 'app', descending: false })
  const filter = Object.hasOwn(filters, appFilter) ? appFilter : 'all'

  const rows = useMemo(() => {
    const found = searchRows(
      (apps ?? []).filter(filters[filter][1]),
      appColumns,
      query
    )
    const column = columns.find((c) => c.id === sort.id) ?? columns[0]
    return sortRows(found, column, sort.descending)
  }, [apps, filter, query, sort])
  const app = apps?.find((a) => a.packageName === selectedApp)

  return (
    <Page
      title="Apps"
      subtitle={apps && `${rows.length} of ${apps.length} shown`}
    >
      {apps ? (
        <>
          <div className={Style.header}>
            <Pills
              value={filter}
              options={Object.entries(filters).map(([key, [label, test]]) => [
                key,
                `${label} ${apps.filter(test).length}`,
              ])}
              onChange={(value) => (scans.appFilter = value)}
            />
            <input
              type="search"
              className={Style.search}
              aria-label="Search apps"
              placeholder="Search by name or package"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className={Style.split}>
            <section className={`${Style.card} ${Style.list}`}>
              <table className={Style.table}>
                <thead>
                  <tr>
                    {columns.map((c) => (
                      <th key={c.id} scope="col">
                        <button
                          onClick={() =>
                            setSort({
                              id: c.id,
                              descending: sort.id === c.id && !sort.descending,
                            })
                          }
                        >
                          {c.title}
                          {sort.id === c.id
                            ? sort.descending
                              ? ' ▼'
                              : ' ▲'
                            : ''}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((a) => (
                    <tr
                      key={a.packageName}
                      className={
                        a.packageName === selectedApp ? Style.chosen : ''
                      }
                      onClick={() => (scans.selectedApp = a.packageName)}
                    >
                      <th scope="row">
                        <button className={Style.name}>
                          <AppLabel
                            name={a.label ?? a.packageName}
                            packageName={a.packageName}
                            icon={a.icon}
                          />
                        </button>
                      </th>
                      <td>
                        {appSource(a)}
                        {a.disabled && (
                          <div className={Style.muted}>Disabled</div>
                        )}
                      </td>
                      <td>{allowed(a) ?? 'Not reported'}</td>
                      <td>
                        <KindChip kind={a.kind} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            <aside
              className={`${Style.card} ${Style.side}`}
              aria-label="Selected app"
            >
              {app ? (
                <AppDetails app={app} snapshot={snapshot!}>
                  <Identity key={app.packageName} app={app} />
                </AppDetails>
              ) : (
                <p className={Style.muted}>
                  Pick an app to see what is known about it.
                </p>
              )}
            </aside>
          </div>
        </>
      ) : (
        <p>The phone did not provide the list of apps.</p>
      )}
    </Page>
  )
})
