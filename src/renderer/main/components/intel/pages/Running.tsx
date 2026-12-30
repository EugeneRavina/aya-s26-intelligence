// What was in memory at the time of the scan
import { observer } from 'mobx-react-lite'
import { useMemo, useState } from 'react'
import scans from '../../../store/scan'
import {
  formatKb,
  processColumns,
  processRows,
  serviceColumns,
  serviceRows,
  type IProcessRow,
  type IServiceRow,
} from '../rows'
import { ProcessDetails, ServiceDetails } from '../Details'
import Table from '../Table'
import { AppLabel, Page, Pills, Stat, Track, when } from '../parts'
import Style from '../Ui.module.scss'

type View = 'apps' | 'processes' | 'services'

interface IGroup {
  key: string
  name: string
  packageName: string | null
  icon: string | null
  processes: IProcessRow[]
  services: IServiceRow[]
  memoryKb: number
  cpu: number | null
}

// Processes and running services under the app they belong to
function groupByApp(processes: IProcessRow[], services: IServiceRow[]) {
  const groups = new Map<string, IGroup>()
  const group = (item: IProcessRow | IServiceRow) => {
    const key = item.packageName
      ? `${item.userId} ${item.packageName}`
      : 'unlinked'
    let found = groups.get(key)
    if (!found) {
      found = {
        key,
        name: item.packageName
          ? (item.label ?? item.packageName) +
            (item.userId ? ` (profile ${item.userId})` : '')
          : 'Not linked to an app',
        packageName: item.packageName,
        icon: item.icon,
        processes: [],
        services: [],
        memoryKb: 0,
        cpu: null,
      }
      groups.set(key, found)
    }
    return found
  }

  for (const p of processes) {
    const g = group(p)
    g.processes.push(p)
    g.memoryKb += p.rssKb
    if (p.cpuPercent !== null) g.cpu = (g.cpu ?? 0) + p.cpuPercent
  }
  for (const s of services) {
    if (s.running) group(s).services.push(s)
  }
  return [...groups.values()].sort((a, b) => b.memoryKb - a.memoryKb)
}

export default observer(function Running() {
  const { snapshot } = scans
  const [view, setView] = useState<View>('apps')
  const [selected, setSelected] = useState<string | null>(null)

  const processes = useMemo(
    () => (snapshot ? processRows(snapshot, snapshot.appInfo) : []),
    [snapshot]
  )
  const services = useMemo(
    () => (snapshot ? serviceRows(snapshot, snapshot.appInfo) : []),
    [snapshot]
  )
  const groups = useMemo(
    () => groupByApp(processes, services),
    [processes, services]
  )

  const serviceKey = (s: IServiceRow) => `${s.userId} ${s.component}`
  // The same service can have more than one record
  const uniqueServices = useMemo(
    () => [...new Map(services.map((s) => [serviceKey(s), s])).values()],
    [services]
  )

  const memory = snapshot?.memory
  const largest = groups[0]?.memoryKb || 1
  const chosenGroup = groups.find((g) => g.key === selected)
  const chosenProcess = processes.find((p) => String(p.pid) === selected)
  const chosenService = uniqueServices.find((s) => serviceKey(s) === selected)

  return (
    <Page
      title="Running now"
      subtitle={
        snapshot && `As it was when scanned, ${when(snapshot.startedAt)}`
      }
    >
      {snapshot && !snapshot.processes ? (
        <p>The phone did not provide the list of processes.</p>
      ) : (
        <>
          <div className={Style.row}>
            <Stat
              label="Apps with something running"
              value={groups.filter((g) => g.packageName).length}
              detail={`${processes.length} processes in total`}
            />
            <Stat
              label="Running services"
              value={
                snapshot?.services
                  ? uniqueServices.filter((s) => s.running).length
                  : 'Not available'
              }
            />
            <Stat
              label="Memory in use"
              value={
                memory?.availableKb != null
                  ? formatKb(memory.totalKb - memory.availableKb)
                  : 'Not available'
              }
              detail={memory && `of ${formatKb(memory.totalKb)}`}
            />
          </div>
          <Pills<View>
            value={view}
            options={[
              ['apps', 'By app'],
              ['processes', 'All processes'],
              ['services', 'All services'],
            ]}
            onChange={(value) => {
              setView(value)
              setSelected(null)
            }}
          />
          <div className={Style.split}>
            <section className={`${Style.card} ${Style.list}`}>
              {view === 'apps' ? (
                <table className={Style.table}>
                  <thead>
                    <tr>
                      <th scope="col">App</th>
                      <th scope="col" className={Style.numeric}>
                        Processes
                      </th>
                      <th scope="col" className={Style.numeric}>
                        Services
                      </th>
                      <th scope="col" className={Style.numeric}>
                        CPU
                      </th>
                      <th scope="col" style={{ width: '28%' }}>
                        Memory
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {groups.map((g) => (
                      <tr
                        key={g.key}
                        className={g.key === selected ? Style.chosen : ''}
                        onClick={() => setSelected(g.key)}
                      >
                        <th scope="row">
                          <button className={Style.name}>
                            <AppLabel
                              name={g.name}
                              packageName={null}
                              icon={g.icon}
                            />
                          </button>
                        </th>
                        <td className={Style.numeric}>{g.processes.length}</td>
                        <td className={Style.numeric}>{g.services.length}</td>
                        <td className={Style.numeric}>
                          {g.cpu === null ? '—' : `${g.cpu.toFixed(1)}%`}
                        </td>
                        <td>
                          <div className={Style.bar}>
                            <span>{formatKb(g.memoryKb)}</span>
                            <Track parts={[['', g.memoryKb / largest]]} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className={Style.plain}>
                  {view === 'processes' ? (
                    <Table
                      key="processes"
                      rows={processes}
                      columns={processColumns}
                      rowKey={(p) => String(p.pid)}
                      selected={selected}
                      onSelect={setSelected}
                    />
                  ) : (
                    <Table
                      key="services"
                      rows={uniqueServices}
                      columns={serviceColumns}
                      rowKey={serviceKey}
                      selected={selected}
                      onSelect={setSelected}
                    />
                  )}
                </div>
              )}
            </section>
            <aside
              className={`${Style.card} ${Style.side}`}
              aria-label="Selection"
            >
              {view === 'apps' && chosenGroup ? (
                <>
                  <h3>{chosenGroup.name}</h3>
                  <h4>Processes ({chosenGroup.processes.length})</h4>
                  <ul>
                    {chosenGroup.processes.map((p) => (
                      <li key={p.pid}>
                        {p.name}, {formatKb(p.rssKb)}
                      </li>
                    ))}
                  </ul>
                  <h4>Running services ({chosenGroup.services.length})</h4>
                  <ul>
                    {chosenGroup.services.map((s) => (
                      <li key={serviceKey(s)}>{s.component.split('/')[1]}</li>
                    ))}
                  </ul>
                </>
              ) : view === 'processes' && chosenProcess && snapshot ? (
                <ProcessDetails process={chosenProcess} snapshot={snapshot} />
              ) : view === 'services' && chosenService ? (
                <ServiceDetails service={chosenService} />
              ) : (
                <p className={Style.muted}>
                  Pick a row to see its parts. Being in memory does not mean an
                  app is doing anything.
                </p>
              )}
            </aside>
          </div>
        </>
      )}
    </Page>
  )
})
