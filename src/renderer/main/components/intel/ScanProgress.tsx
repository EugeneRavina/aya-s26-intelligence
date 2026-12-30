// Shows that a scan is running, and how far along it is
import { LoadingCircle } from 'share/renderer/components/loading'
import type { IScanProgress } from '../../../../main/lib/intel/types'
import Style from './Scan.module.scss'

const steps = {
  data: 'Step 1 of 2: collecting data from the phone',
  names: 'Step 2 of 2: reading app names and icons',
}

export default function ScanProgress(props: {
  progress: IScanProgress | null
}) {
  const { progress } = props
  const counted = progress !== null && progress.total > 0

  return (
    <div className={Style.progress} role="status">
      <LoadingCircle className={Style.spinner} />
      <span>
        {progress ? steps[progress.step] : 'Starting the scan'}
        {counted ? ` (${progress.done} of ${progress.total})` : '…'}
      </span>
      {counted && <progress value={progress.done} max={progress.total} />}
      <span className={Style.hint}>Keep the phone connected</span>
    </div>
  )
}
