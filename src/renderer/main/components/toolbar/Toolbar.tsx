// The side menu: the phone, the scanner's pages and AYA's own tools
import { observer } from 'mobx-react-lite'
import { useState } from 'react'
import isEmpty from 'licia/isEmpty'
import { t } from 'common/util'
import store from '../../store'
import Icon, { IconName } from '../intel/icons'
import SettingsModal from './SettingsModal'
import Style from './Toolbar.module.scss'

const pages: [IconName, string][] = [
  ['home', 'Home'],
  ['apps', 'Apps'],
  ['running', 'Running now'],
  ['battery', 'Battery'],
  ['network', 'Network'],
  ['permissions', 'Permissions'],
  ['changes', 'What changed'],
  ['reports', 'Reports'],
  ['preferences', 'Settings'],
]

const tools = [
  'overview',
  'file',
  'application',
  'process',
  'performance',
  'shell',
  'layout',
  'screenshot',
  'logcat',
  'webview',
]

export default observer(function Toolbar() {
  const { panel, device, devices } = store
  const [toolsOpen, setToolsOpen] = useState(false)
  const [settings, setSettings] = useState(false)
  // Stays open while one of the tools is showing
  const showTools = toolsOpen || tools.includes(panel)
  const dark = store.theme === 'dark'

  const item = (id: string, label: string, icon?: IconName) => (
    <button
      key={id}
      className={`${Style.item} ${panel === id ? Style.on : ''}`}
      aria-current={panel === id ? 'page' : undefined}
      onClick={() => store.selectPanel(id)}
    >
      {icon && <Icon name={icon} />}
      {label}
    </button>
  )

  return (
    <nav className={Style.sidebar} aria-label="Main">
      <div className={Style.brand}>
        Android
        <br />
        Intelligence
      </div>
      <div className={Style.device}>
        <select
          aria-label="Phone"
          disabled={isEmpty(devices)}
          value={device ? device.id : ''}
          onChange={(e) => store.selectDevice(e.target.value)}
        >
          {isEmpty(devices) ? (
            <option value="">{t('deviceNotConnected')}</option>
          ) : (
            devices.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.id})
              </option>
            ))
          )}
        </select>
        <div className={Style.status}>
          <span className={device ? Style.connected : ''} />
          {device ? 'Connected' : 'Waiting for a phone'}
        </div>
        <div className={Style.deviceActions}>
          <button
            title={t('deviceManager')}
            aria-label={t('deviceManager')}
            onClick={() => main.showDevices()}
          >
            <Icon name="devices" />
          </button>
          <button
            title={t('screencast')}
            aria-label={t('screencast')}
            disabled={!device}
            onClick={() => main.showScreencast()}
          >
            <Icon name="screen" />
          </button>
          <button
            title={t('settings')}
            aria-label={t('settings')}
            onClick={() => setSettings(true)}
          >
            <Icon name="gear" />
          </button>
        </div>
      </div>
      <div className={Style.menu}>
        {pages.map(([id, label]) => item(id, label, id))}
        <button
          className={Style.group}
          aria-expanded={showTools}
          onClick={() => setToolsOpen(!showTools)}
        >
          Phone tools
          <span className={showTools ? Style.open : ''}>
            <Icon name="chevron" size={14} />
          </span>
        </button>
        {showTools && tools.map((id) => item(id, t(id)))}
      </div>
      <button
        className={Style.theme}
        onClick={() => store.settings.set('theme', dark ? 'light' : 'dark')}
      >
        <Icon name={dark ? 'sun' : 'moon'} />
        {dark ? 'Switch to light' : 'Switch to dark'}
      </button>
      <SettingsModal visible={settings} onClose={() => setSettings(false)} />
    </nav>
  )
})
