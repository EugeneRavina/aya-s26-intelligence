// The "Save Device Scan" menu item
import { dialog, shell } from 'electron'
import log from 'share/common/log'
import { summarize } from './scan'
import { scanDevice } from './scans'

const logger = log('intelScan')

async function scan() {
  try {
    const { outDir, snapshot, named } = await scanDevice()
    const { response } = await dialog.showMessageBox({
      type: 'info',
      title: 'Device scan',
      message: `Scan saved: ${snapshot.device.model ?? 'unknown device'}`,
      detail: `${summarize(snapshot)}\nApp names read: ${named}`,
      buttons: ['OK', 'Open folder'],
    })
    if (response === 1) shell.openPath(outDir)
  } catch (e) {
    logger.error('scan failed', e)
    dialog.showErrorBox('Device scan failed', (e as Error).message)
  }
}

export const scanMenuItem = {
  label: 'Save Device Scan',
  click: () => void scan(),
}
