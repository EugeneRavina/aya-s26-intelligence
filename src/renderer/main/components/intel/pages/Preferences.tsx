// What the scanner may do, and how it looks
import { observer } from 'mobx-react-lite'
import { ReactNode, useState } from 'react'
import store from '../../../store'
import scans from '../../../store/scan'
import SettingsModal from '../../toolbar/SettingsModal'
import { Page, Pills } from '../parts'
import Style from '../Ui.module.scss'

function Setting(props: {
  title: string
  detail: string
  children: ReactNode
}) {
  return (
    <div className={Style.listRow}>
      <div className={Style.grow}>
        <strong>{props.title}</strong>
        <div className={Style.muted}>{props.detail}</div>
      </div>
      {props.children}
    </div>
  )
}

export default observer(function Preferences() {
  const [ayaSettings, setAyaSettings] = useState(false)

  return (
    <Page
      title="Settings"
      subtitle="What the scanner may do, and how it looks"
      always
    >
      <section className={Style.card}>
        <h2>Privacy</h2>
        <div>
          <Setting
            title="Online lookups"
            detail="Lets you send one app’s package name to Google, when you ask"
          >
            <label className={Style.headerActions}>
              <input
                type="checkbox"
                checked={scans.online}
                onChange={(e) => scans.setOnline(e.target.checked)}
              />
              Allow
            </label>
          </Setting>
          <Setting
            title="AI explanations"
            detail="No provider chosen yet, so nothing is sent"
          >
            <strong>Not set up</strong>
          </Setting>
          <Setting
            title="Secure Folder"
            detail="Its apps are left out of every scan"
          >
            <strong>Excluded</strong>
          </Setting>
        </div>
      </section>
      <section className={Style.card}>
        <h2>Appearance</h2>
        <Pills
          value={store.settings.theme}
          options={[
            ['system', 'Same as Windows'],
            ['light', 'Light'],
            ['dark', 'Dark'],
          ]}
          onChange={(theme) => store.settings.set('theme', theme)}
        />
      </section>
      <section className={Style.card}>
        <h2>Files and device tools</h2>
        <div>
          <Setting
            title="Saved scans"
            detail="Kept in a folder on this PC. Nothing is uploaded."
          >
            <button
              className={Style.quiet}
              onClick={() => main.openScanFolder()}
            >
              Open folder
            </button>
          </Setting>
          <Setting title="AYA settings" detail="Language, ADB and title bar">
            <button
              className={Style.quiet}
              onClick={() => setAyaSettings(true)}
            >
              Open
            </button>
          </Setting>
        </div>
      </section>
      <SettingsModal
        visible={ayaSettings}
        onClose={() => setAyaSettings(false)}
      />
    </Page>
  )
})
