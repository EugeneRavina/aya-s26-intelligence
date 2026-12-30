// The "What is it?" part of an app's details
import { observer } from 'mobx-react-lite'
import { useState } from 'react'
import type { IApp } from '../../../../main/lib/intel/types'
import scans from '../../store/scan'
import { identify } from './identify'
import Style from './Scan.module.scss'

interface IProps {
  app: IApp
}

export default observer(function Identity(props: IProps) {
  const { app } = props
  const { packageName } = app
  const research = Object.hasOwn(scans.research, packageName)
    ? scans.research[packageName]
    : undefined
  const identity = identify(app, research)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { online, setOnline } = scans

  async function lookup() {
    setBusy(true)
    setError('')
    try {
      scans.addResearch(await main.lookupPlay(packageName))
    } catch (e) {
      setError(
        (e as Error).message.replace(
          /^Error invoking remote method.*?Error: /,
          ''
        )
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={Style.identity}>
      <h4>What is it?</h4>
      <p>
        <strong>{identity.summary}</strong>
        {identity.confidence && ` · ${identity.confidence} confidence`}
      </p>
      <ul>
        {identity.evidence.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      {research?.description ? (
        <p>
          {research.description}
          <br />
          <em>
            Google Play, checked{' '}
            {new Date(research.checkedAt).toLocaleDateString()}
          </em>
        </p>
      ) : (
        <p>Purpose: unknown. No source has described it yet.</p>
      )}
      <label className={Style.allow}>
        <input
          type="checkbox"
          checked={online}
          onChange={(e) => setOnline(e.target.checked)}
        />
        Online lookups
      </label>
      {online && (
        <>
          <div className={Style.actions}>
            <button onClick={lookup} disabled={busy}>
              {busy
                ? 'Looking up…'
                : research
                  ? 'Check Play again'
                  : 'Look up on Google Play'}
            </button>
            {research?.listed && (
              <button onClick={() => main.openExternal(research.source)}>
                Open Play page
              </button>
            )}
            <button
              onClick={() =>
                main.openExternal(
                  `https://www.google.com/search?q=${encodeURIComponent(`"${packageName}" android`)}`
                )
              }
            >
              Search the web
            </button>
          </div>
          <p className={Style.hint}>
            These buttons send this app&apos;s package name, {packageName}, to
            Google.
          </p>
        </>
      )}
      {error && <p className={Style.error}>{error}</p>}
    </div>
  )
})
