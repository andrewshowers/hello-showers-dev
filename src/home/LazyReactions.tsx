// Likes and comments bring in Supabase's code, so (like the guestbook) they
// load only when a window that shows them opens.
import { lazy, useState } from 'react'
import { LazyBoundary, LoadError } from './LazyBoundary'

const Likes = lazy(() => import('./Likes'))
const Comments = lazy(() => import('./Comments'))

// itemId: the item's path on the site, like 'projects/homelab'.
// signInBelow: see Likes.tsx.
export function LazyLikes({ itemId, signInBelow }: { itemId: string; signInBelow?: boolean }) {
  return (
    <LazyBoundary fallback={<LoadError part="likes" />}>
      <Likes itemId={itemId} signInBelow={signInBelow} />
    </LazyBoundary>
  )
}

// On a post, likes normally share the comments' sign-in form. If comments
// can't load, let likes show their own form just as they do on a project.
export function LazyPostReactions({ itemId }: { itemId: string }) {
  const [commentsFailed, setCommentsFailed] = useState(false)
  return (
    <>
      <LazyLikes itemId={itemId} signInBelow={!commentsFailed} />
      <LazyBoundary
        loading={<p className="text-dim">Loading comments…</p>}
        fallback={<LoadError part="comments" />}
        onError={() => setCommentsFailed(true)}
      >
        <Comments itemId={itemId} />
      </LazyBoundary>
    </>
  )
}
