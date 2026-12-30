// An app's icon and name, with its package name so that apps sharing a name
// can still be told apart
import defaultIcon from '../../../assets/default-icon.png'
import Style from './Scan.module.scss'

export default function AppName(props: {
  name: string
  packageName: string
  icon: string | null
}) {
  const { name, packageName, icon } = props

  return (
    <span className={Style.app}>
      <img src={icon ?? defaultIcon} alt="" />
      {name}
      {name !== packageName && (
        <span className={Style.package}>{packageName}</span>
      )}
    </span>
  )
}
