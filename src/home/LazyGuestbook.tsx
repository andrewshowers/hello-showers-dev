// The guestbook brings in Supabase's code, so it loads only when its window
// opens; everyone else's page stays as light as before.
import { lazy } from 'react'
import { LazyBoundary, LoadError } from './LazyBoundary'

const Guestbook = lazy(() => import('./Guestbook'))

export function LazyGuestbook() {
  return (
    <LazyBoundary
      loading={<p className="text-dim">Loading…</p>}
      fallback={<LoadError part="the guestbook" />}
    >
      <Guestbook />
    </LazyBoundary>
  )
}
