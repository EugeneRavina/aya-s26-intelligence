// What the scanner pages share: the saved scans, the one being looked at, and
// what has been looked up about its apps
import { makeAutoObservable, observable, runInAction } from 'mobx'
import type {
  IScanInfo,
  IScanProgress,
  IScanView,
} from '../../../main/lib/intel/types'
import type { IResearch } from '../../../main/lib/intel/research/types'
import { appRows } from '../components/intel/rows'

const onlineKey = 'intelOnlineLookups'

// Electron wraps errors from the main process in its own wording
export const errorMessage = (e: unknown) =>
  (e as Error).message.replace(/^Error invoking remote method.*?Error: /, '')

class ScanStore {
  scans: IScanInfo[] = []
  id = ''
  snapshot: IScanView | null = null
  research: Record<string, IResearch> = {}
  progress: IScanProgress | null = null
  scanning = false
  error = ''
  // Nothing is sent anywhere until this is turned on
  online = localStorage.getItem(onlineKey) === 'on'
  // Kept here so that one page can send you to a choice on another
  selectedApp: string | null = null
  appFilter = 'all'
  access = 'Camera'

  constructor() {
    makeAutoObservable(this, {
      scans: observable.ref,
      snapshot: observable.ref,
      research: observable.ref,
      progress: observable.ref,
    })
    main.on('scanProgress', (progress: IScanProgress | null) =>
      runInAction(() => (this.progress = progress))
    )
    // Also covers a scan started from the Tools menu
    main.on('scanSaved', () => this.refresh())
    this.refresh()
    this.loadResearch()
  }

  get busy() {
    return this.scanning || this.progress !== null
  }

  get apps() {
    const { snapshot } = this
    return snapshot ? appRows(snapshot, snapshot.appInfo, this.research) : null
  }

  // Only earlier scans of the same phone model can be compared with
  get earlier() {
    const current = this.scans.find((s) => s.id === this.id)
    if (!current) return []
    return this.scans.filter(
      (s) => s.model === current.model && s.startedAt < current.startedAt
    )
  }

  refresh = async (wanted?: string) => {
    try {
      const scans = await main.listScans()
      runInAction(() => {
        this.scans = scans
        const kept = scans.some((s) => s.id === this.id) ? this.id : ''
        this.id = wanted ?? (kept || (scans[0]?.id ?? ''))
      })
      await this.load()
    } catch (e) {
      runInAction(() => (this.error = errorMessage(e)))
    }
  }

  private load = async () => {
    const { id } = this
    const snapshot = id ? await main.readScan(id) : null
    // Another scan may have been picked in the meantime
    if (id === this.id) runInAction(() => (this.snapshot = snapshot))
  }

  selectScan = (id: string) => {
    this.selectedApp = null
    this.refresh(id)
  }

  newScan = async (serial: string) => {
    this.scanning = true
    this.error = ''
    try {
      await this.refresh(await main.runScan(serial))
    } catch (e) {
      runInAction(() => (this.error = errorMessage(e)))
    } finally {
      runInAction(() => (this.scanning = false))
    }
  }

  private loadResearch = async () => {
    const research = await main.readResearch()
    runInAction(() => (this.research = { ...research, ...this.research }))
  }

  addResearch = (found: IResearch) => {
    this.research = { ...this.research, [found.packageName]: found }
  }

  setOnline = (on: boolean) => {
    localStorage.setItem(onlineKey, on ? 'on' : 'off')
    this.online = on
  }
}

export default new ScanStore()
