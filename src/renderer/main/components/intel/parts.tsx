// Pieces the scanner's pages are built from. Values come from the phone, so
// they are only ever rendered as text by React, never as HTML.
import { observer } from 'mobx-react-lite'
import { PropsWithChildren, ReactNode } from 'react'
import store from '../../store'
import scans from '../../store/scan'
import type { AppKind } from './rows'
import ScanProgress from './ScanProgress'
import Style from './Ui.module.scss'

export const when = (date: string) =>
  new Date(date).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })

interface IPageProps {
  title: string
  subtitle?: ReactNode
  // Shown even before there is a saved scan
  always?: boolean
}

// A title, the choice of scan, and what is going on with scanning
export const Page = observer(function Page(
  props: PropsWithChildren<IPageProps>
) {
  const { device } = store
  const { snapshot, busy, error } = scans
  const empty = !snapshot && !props.always

  return (
    <div className={Style.page}>
      <div className={Style.inner}>
        <header className={Style.header}>
          <div>
            <h1>{props.title}</h1>
            {props.subtitle && <p className={Style.muted}>{props.subtitle}</p>}
          </div>
          <div className={Style.headerActions}>
            {scans.scans.length > 0 && (
              <select
                className={Style.select}
                aria-label="Scan to show"
                value={scans.id}
                onChange={(e) => scans.selectScan(e.target.value)}
              >
                {scans.scans.map((scan) => (
                  <option key={scan.id} value={scan.id}>
                    {when(scan.startedAt)}, {scan.model ?? 'unknown phone'}
                  </option>
                ))}
              </select>
            )}
            <button
              className={Style.primary}
              disabled={!device || busy}
              title={device ? '' : 'Connect your phone to scan it'}
              onClick={() => scans.newScan(device!.id)}
            >
              {busy ? 'Scanning…' : 'Scan now'}
            </button>
          </div>
        </header>
        {busy && (
          <div className={Style.banner}>
            <ScanProgress progress={scans.progress} />
          </div>
        )}
        {error && <div className={Style.error}>{error}</div>}
        {empty ? (
          <section className={`${Style.card} ${Style.empty}`}>
            <h2>No scan yet</h2>
            <p className={Style.muted}>
              Connect your phone with USB debugging on, then press Scan now.
              Nothing on the phone is changed.
            </p>
          </section>
        ) : (
          props.children
        )}
      </div>
    </div>
  )
})

export function Stat(props: {
  label: string
  value: ReactNode
  detail?: ReactNode
}) {
  return (
    <section className={`${Style.card} ${Style.stat}`}>
      <span className={Style.muted}>{props.label}</span>
      <strong>{props.value}</strong>
      {props.detail && <span className={Style.muted}>{props.detail}</span>}
    </section>
  )
}

export function Pills<T extends string>(props: {
  value: T
  options: [T, string][]
  onChange: (value: T) => void
}) {
  return (
    <div className={Style.pills}>
      {props.options.map(([value, label]) => (
        <button
          key={value}
          className={`${Style.pill} ${value === props.value ? Style.on : ''}`}
          aria-pressed={value === props.value}
          onClick={() => props.onChange(value)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

export const kindNames: Record<AppKind, string> = {
  phone: 'Came with phone',
  identified: 'Identified',
  unknown: 'Not identified',
}

export function KindChip(props: { kind: AppKind }) {
  return (
    <span className={`${Style.chip} ${Style[props.kind]}`}>
      {kindNames[props.kind]}
    </span>
  )
}

const tileColors = [
  '#3d39d6',
  '#0f7c6c',
  '#a23b5c',
  '#7a3e9d',
  '#1f6fb2',
  '#a4500a',
  '#5b5f88',
]

// The app's own icon, or its first letter when the phone gave none
export function AppIcon(props: { name: string; icon: string | null }) {
  const { name, icon } = props
  if (icon) return <img className={Style.icon} src={icon} alt="" />

  const code = [...name].reduce((sum, c) => sum + c.charCodeAt(0), 0)
  return (
    <span
      className={Style.icon}
      aria-hidden="true"
      style={{ background: tileColors[code % tileColors.length] }}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  )
}

export function AppLabel(props: {
  name: string
  packageName: string | null
  icon: string | null
}) {
  const { name, packageName, icon } = props

  return (
    <>
      <AppIcon name={name} icon={icon} />
      <span>
        <strong>{name}</strong>
        {packageName && packageName !== name && (
          <span className={`${Style.muted} ${Style.small}`}>{packageName}</span>
        )}
      </span>
    </>
  )
}

export function Bar(props: { label: string; share: number; value: string }) {
  return (
    <div className={Style.bar}>
      <div>
        <span>{props.label}</span>
        <span className={Style.muted}>{props.value}</span>
      </div>
      <Track parts={[['', props.share]]} />
    </div>
  )
}

// Shares of the largest value, drawn side by side
export function Track(props: { parts: [string, number, string?][] }) {
  return (
    <div className={Style.track}>
      {props.parts
        .filter(([, share]) => share > 0)
        .map(([kind, share, title], i) => (
          <i
            key={i}
            className={kind ? Style[kind] : ''}
            title={title}
            style={{ width: `${Math.max(share * 100, 0.6)}%` }}
          />
        ))}
    </div>
  )
}
