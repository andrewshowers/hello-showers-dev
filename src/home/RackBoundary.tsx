// Catches anything that goes wrong inside the rack, so the rest of the page
// keeps working. Without it, one error (no WebGL in this browser, the rack's
// file failing to download) would blank the whole page.
//
// Error boundaries are the one thing React still writes as a class: a
// function component can't catch errors from the components inside it.

import { Component, type ReactNode } from 'react'

type Props = { children: ReactNode; mobile: boolean }
type State = { failed: boolean }

export class RackBoundary extends Component<Props, State> {
  state: State = { failed: false }

  // React calls this when a component inside throws. Returning failed: true
  // makes render() below show the note instead of the rack.
  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    // Still log it, for whoever is looking at the browser's console.
    console.warn('The rack could not be drawn:', error)
  }

  render() {
    if (!this.state.failed) return this.props.children
    if (this.props.mobile) return null // The CSS panels are still there.
    return (
      <div className="flex items-center justify-center border-l border-line p-8 text-xs text-dim">
        <p>[ rack offline: this browser can't draw it. Use the index to open a section. ]</p>
      </div>
    )
  }
}
