import Toolbar from './components/toolbar/Toolbar'
import Logcat from './components/logcat/Logcat'
import Shell from './components/shell/Shell'
import Overview from './components/overview/Overview'
import Screenshot from './components/screenshot/Screenshot'
import Process from './components/process/Process'
import Performance from './components/performance/Performance'
import Webview from './components/webview/Webview'
import Application from './components/application/Application'
import File from './components/file/File'
import Layout from './components/layout/Layout'
import Home from './components/intel/pages/Home'
import Apps from './components/intel/pages/Apps'
import Running from './components/intel/pages/Running'
import Battery from './components/intel/pages/Battery'
import Network from './components/intel/pages/Network'
import Permissions from './components/intel/pages/Permissions'
import Changes from './components/intel/pages/Changes'
import Reports from './components/intel/pages/Reports'
import Preferences from './components/intel/pages/Preferences'
import ScanBoundary from './components/intel/ScanBoundary'
import Style from './App.module.scss'
import { useState, useEffect, PropsWithChildren, FC } from 'react'
import store from './store'
import scans from './store/scan'
import './intel.scss'
import { observer } from 'mobx-react-lite'
import { useCheckUpdate } from 'share/renderer/lib/hooks'

const pages = {
  home: Home,
  apps: Apps,
  running: Running,
  battery: Battery,
  network: Network,
  permissions: Permissions,
  changes: Changes,
  reports: Reports,
  preferences: Preferences,
}

export default observer(function App() {
  useCheckUpdate('https://aya.liriliri.io')

  // Scans can also be saved from outside the app, so look again on each visit
  const { panel } = store
  useEffect(() => {
    if (Object.hasOwn(pages, panel)) scans.refresh()
  }, [panel])

  return (
    <>
      <Toolbar />
      {store.ready && (
        <div className={Style.workspace}>
          <div
            className={Style.panels}
            key={store.device ? store.device.id : ''}
          >
            <Panel panel="overview">
              <Overview />
            </Panel>
            <Panel panel="application">
              <Application />
            </Panel>
            <Panel panel="screenshot">
              <Screenshot />
            </Panel>
            <Panel panel="logcat">
              <Logcat />
            </Panel>
            <Panel panel="shell">
              <Shell />
            </Panel>
            <Panel panel="process">
              <Process />
            </Panel>
            <Panel panel="performance">
              <Performance />
            </Panel>
            <Panel panel="webview">
              <Webview />
            </Panel>
            <Panel panel="file">
              <File />
            </Panel>
            <Panel panel="layout">
              <Layout />
            </Panel>
            {Object.entries(pages).map(([name, Page]) => (
              <Panel key={name} panel={name}>
                <ScanBoundary>
                  <Page />
                </ScanBoundary>
              </Panel>
            ))}
          </div>
        </div>
      )}
    </>
  )
})

interface IPanelProps {
  panel: string
}

const Panel: FC<PropsWithChildren<IPanelProps>> = observer(
  function Panel(props) {
    const [used, setUsed] = useState(false)

    let visible = false

    if (store.panel === props.panel) {
      if (!used) {
        setUsed(true)
      }
      visible = true
    }

    const style: React.CSSProperties = {}
    if (!visible) {
      style.opacity = 0
      style.pointerEvents = 'none'
    }

    return (
      <div className={Style.panel} style={style} inert={!visible}>
        {used ? props.children : null}
      </div>
    )
  }
)
