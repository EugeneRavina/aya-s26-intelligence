// Enforces read-only mode in the main process. This module must be imported
// before any other module that registers an IPC handler.
import { dialog, ipcMain } from 'electron'
import { isAllowed, isReadOnly } from './policy'

const reported = new Set<string>()

function block(channel: string): never {
  // Some tabs retry, so explain each blocked action only once per run
  if (!reported.has(channel)) {
    reported.add(channel)
    dialog.showMessageBox({
      type: 'info',
      title: 'Read-only mode',
      message: `Blocked: ${channel}`,
      detail: 'AYA is in read-only mode and will not change the phone.',
    })
  }

  throw new Error(`Read-only mode: ${channel} is blocked`)
}

if (isReadOnly) {
  const handle = ipcMain.handle.bind(ipcMain)
  ipcMain.handle = (channel, listener) => {
    handle(channel, isAllowed(channel) ? listener : () => block(channel))
  }
}
