// What differs between an earlier scan and the one being shown
import { useEffect, useState } from 'react'
import type { IComparison } from '../../../../main/lib/intel/history/types'
import scans, { errorMessage } from '../../store/scan'
import { runInAction } from 'mobx'

export default function useComparison(baseline: string) {
  const { id, snapshot } = scans
  const [comparison, setComparison] = useState<IComparison | null>(null)

  useEffect(() => {
    setComparison(null)
    if (!id || !baseline) return
    let stale = false
    main
      .compareScans(baseline, id)
      .then((result) => !stale && setComparison(result))
      .catch((e) => runInAction(() => (scans.error = errorMessage(e))))
    return () => {
      stale = true
    }
  }, [id, baseline, snapshot])

  return comparison
}
