import { Component, Suspense, type ReactNode } from 'react'

type Props = {
  children: ReactNode
  loading?: ReactNode
  fallback: ReactNode
  onError?: () => void
}

// Suspense handles the wait. If the download fails, React throws the error
// to the nearest boundary. Keep one around each lazy part so its neighbours
// stay usable. Window keys its contents by path, so each window starts fresh.
export class LazyBoundary extends Component<Props> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    this.props.onError?.()
  }

  render() {
    if (this.state.failed) return this.props.fallback
    return <Suspense fallback={this.props.loading ?? null}>{this.props.children}</Suspense>
  }
}

// A tab can still be asking for an old filename after a deploy. Reloading
// gets the current filenames and clears the browser's failed imports.
export function LoadError({ part }: { part: string }) {
  return (
    <div className="flex flex-wrap items-center gap-3 py-2">
      <span role="alert">Couldn't load {part}.</span>
      <button
        type="button"
        className="border border-line px-3 py-1 hover:bg-ink hover:text-paper"
        onClick={() => window.location.reload()}
      >
        Reload page
      </button>
    </div>
  )
}
