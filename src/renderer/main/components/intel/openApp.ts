// Ways from one page to a choice on another
import store from '../../store'
import scans from '../../store/scan'

export function showApps(filter: string, selected: string | null = null) {
  scans.appFilter = filter
  scans.selectedApp = selected
  store.selectPanel('apps')
}

export function showPermission(access: string) {
  scans.access = access
  store.selectPanel('permissions')
}
