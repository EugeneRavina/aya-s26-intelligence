// Keeps an error on the Scan screen from blanking the whole window
import { Component, PropsWithChildren } from 'react'
import Style from './Scan.module.scss'

export default class ScanBoundary extends Component<
  PropsWithChildren,
  { error: string }
> {
  state = { error: '' }

  static getDerivedStateFromError(error: Error) {
    return { error: error.message }
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children

    return (
      <div className={Style.empty}>
        This screen hit an error: {error}. Restart AYA to try again.
      </div>
    )
  }
}
