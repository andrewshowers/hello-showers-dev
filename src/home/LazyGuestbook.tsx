// The guestbook brings in Supabase's code, so it loads only when its window
// opens; everyone else's page stays as light as before.
import { lazy, Suspense } from 'react'

const Guestbook = lazy(() => import('./Guestbook'))

export function LazyGuestbook() {
  return (
    // Suspense: shows "Loading…" while the guestbook's file downloads.
    <Suspense fallback={<p className="text-dim">Loading…</p>}>
      <Guestbook />
    </Suspense>
  )
}
