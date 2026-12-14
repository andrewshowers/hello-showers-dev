// Likes and comments bring in Supabase's code, so (like the guestbook) they
// load only when a window that shows them opens.
import { lazy, Suspense } from 'react'

const Likes = lazy(() => import('./Likes'))
const Comments = lazy(() => import('./Comments'))

// itemId: the item's path on the site, like 'projects/homelab'.
// signInBelow: see Likes.tsx.
export function LazyLikes({ itemId, signInBelow }: { itemId: string; signInBelow?: boolean }) {
  return (
    <Suspense fallback={null}>
      <Likes itemId={itemId} signInBelow={signInBelow} />
    </Suspense>
  )
}

export function LazyComments({ itemId }: { itemId: string }) {
  return (
    <Suspense fallback={<p className="text-dim">Loading comments…</p>}>
      <Comments itemId={itemId} />
    </Suspense>
  )
}
