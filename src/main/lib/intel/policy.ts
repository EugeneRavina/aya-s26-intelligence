// Which window-to-app (IPC) calls are permitted in read-only mode.
// Anything not listed here is blocked, so new actions start out blocked.

// Set AYA_ALLOW_CHANGES=1 before starting AYA to permit changes. It is an
// environment variable so that the window cannot switch read-only mode off.
export const isReadOnly = process.env.AYA_ALLOW_CHANGES !== '1'

const readDevice = [
  'getDevices',
  'getOverview',
  'getPerformance',
  'getMemory',
  'getUptime',
  'getProcesses',
  'getTopPackage',
  'getFps',
  'getPackages',
  'getPackageInfos',
  'readDir',
  'statFile',
  'pullFile',
  'openFile',
  'getFileUrl',
  'screencap',
  'dumpWindowHierarchy',
  'openLogcat',
  'closeLogcat',
  'pauseLogcat',
  'resumeLogcat',
  'listForwards',
  'listReverses',
  // Runs only the scan's fixed read-only commands
  'runScan',
]

const connection = [
  'connectDevice',
  'disconnectDevice',
  'pairDevice',
  'restartAdbServer',
]

// Windows, settings and other things that happen only on this PC
const desktop = [
  'updateMenu',
  'listScans',
  'readScan',
  'compareScans',
  'readResearch',
  // Sends one package name to Google Play, when the user asks
  'lookupPlay',
  'openScanFolder',
  'getAvds',
  'getDevicesStore',
  'setDevicesStore',
  'getMainStore',
  'setMainStore',
  'getScreencastStore',
  'setScreencastStore',
  'setScreencastAlwaysOnTop',
  'closeScreencast',
  'showDevices',
  'getSettingsStore',
  'setSettingsStore',
  'getMemStore',
  'setMemStore',
  'showOpenDialog',
  'showSaveDialog',
  'showContextMenu',
  'showItemInFolder',
  'openExternal',
  'openPath',
  'openWindow',
  'getOpenFile',
  'resolveResources',
  'getFileIcon',
  'getLanguage',
  'getTheme',
  'showTerminal',
  'getLogs',
  'clearLogs',
  'showVideo',
  'sendToWindow',
  'showProcess',
  'getProcessData',
  'getCpuAndMem',
  'killProcess',
  'toggleDevTools',
  'openDevtools',
  'debugMainProcess',
  'relaunch',
  'closeWin',
  'hideWin',
  'toggleWinMaximize',
  'isCustomTitlebar',
  // Draws the menu bar (custom-electron-titlebar)
  'request-application-menu',
  'menu-icon:request',
  'window-event:is-maximized',
  'update-window-controls',
  'theme-config:get',
]

const allowed = new Set([...readDevice, ...connection, ...desktop])

export function isAllowed(channel: string) {
  return !isReadOnly || allowed.has(channel)
}
