import { ReactNode } from 'react'
import type { ISnapshot } from '../../../../main/lib/intel/types'
import { formatKb, IAppRow, IProcessRow, IServiceRow } from './rows'
import AppName from './AppName'
import Style from './Scan.module.scss'

export function AppDetails(props: {
  app: IAppRow
  snapshot: ISnapshot
  children?: ReactNode
}) {
  const { app, snapshot } = props
  const ofApp = (item: { packageName: string | null; userId: number }) =>
    item.packageName === app.packageName && item.userId === snapshot.scannedUser
  const names = (granted: boolean) =>
    app.permissions
      ?.filter((p) => p.granted === granted)
      .map((p) => p.name)
      .sort() ?? []

  return (
    <>
      <h3>
        <AppName
          name={app.label ?? app.packageName}
          packageName={app.packageName}
          icon={app.icon}
        />
      </h3>
      {props.children}
      <Fields
        fields={[
          ['Version', app.versionName],
          ['Version code', app.versionCode],
          ['Target SDK', app.targetSdk],
          ['Installer', app.installer ?? 'Not recorded'],
          ['First installed', app.firstInstalled],
          ['Last updated', app.lastUpdated],
          ['User ID', app.uid],
          ['APK', app.apkPath],
        ]}
      />
      {app.permissions ? (
        <>
          <List title="Permissions granted" items={names(true)} />
          <List title="Permissions not granted" items={names(false)} />
        </>
      ) : (
        <p>
          Permissions: not reported. Android lists them elsewhere for apps that
          share a user ID.
        </p>
      )}
      {snapshot.processes && (
        <List
          title="Processes"
          items={snapshot.processes
            .filter(ofApp)
            .map((p) => `${p.name} (PID ${p.pid}, ${formatKb(p.rssKb)})`)}
        />
      )}
      {snapshot.services && (
        <List
          title="Services"
          items={snapshot.services
            .filter(ofApp)
            .map((s) => s.component.split('/')[1])}
        />
      )}
    </>
  )
}

export function ProcessDetails(props: {
  process: IProcessRow
  snapshot: ISnapshot
}) {
  const { process, snapshot } = props
  const linked = {
    name: 'The process name matches the package',
    uid: 'The user ID belongs to this app only',
  }

  return (
    <>
      <h3>{process.name}</h3>
      <Fields
        fields={[
          [
            'App',
            process.label ?? process.packageName ?? 'Not linked to an app',
          ],
          ['Package', process.packageName ?? 'Not linked to an app'],
          ['Linked because', process.match && linked[process.match]],
          ['PID', process.pid],
          ['Parent PID', process.ppid],
          ['User', process.user],
          ['User ID', process.uid],
          ['CPU %', process.cpuPercent],
          ['Memory (RSS)', formatKb(process.rssKb)],
        ]}
      />
      {snapshot.services && (
        <List
          title="Services in this process"
          items={snapshot.services
            .filter((s) => s.pid === process.pid)
            .map((s) => s.component)}
        />
      )}
    </>
  )
}

export function ServiceDetails(props: { service: IServiceRow }) {
  const { service } = props

  return (
    <>
      <h3>{service.component}</h3>
      <Fields
        fields={[
          ['App', service.label ?? service.packageName],
          ['Package', service.packageName],
          ['Process', service.processName],
          ['Running', service.running ? 'Yes' : 'No'],
          ['PID', service.pid ?? 'Not running'],
          ['Start requested', service.startRequested ? 'Yes' : 'No'],
          ['Permission needed to use it', service.permission ?? 'None listed'],
          ['Foreground', 'Not determined'],
          ['Profile', service.userId],
        ]}
      />
    </>
  )
}

function Fields(props: { fields: [string, string | number | null][] }) {
  return (
    <dl className={Style.fields}>
      {props.fields.map(([name, value]) => (
        <Field key={name} name={name}>
          {value ?? 'Not available'}
        </Field>
      ))}
    </dl>
  )
}

function Field(props: { name: string; children: ReactNode }) {
  return (
    <>
      <dt>{props.name}</dt>
      <dd>{props.children}</dd>
    </>
  )
}

function List(props: { title: string; items: string[] }) {
  return (
    <>
      <h4>
        {props.title} ({props.items.length})
      </h4>
      <ul>
        {props.items.map((item, i) => (
          <li key={i}>{item.replace(/^android\.permission\./, '')}</li>
        ))}
      </ul>
    </>
  )
}
