// The like button for a project or post. Anyone sees the count; signing in
// lets you like it (once) or take your like back.
//
// The rules are in the database (supabase/migrations/*_likes_and_comments.sql):
// you can only see and change your own likes, and the totals come from the
// like_counts() function, which never says who liked what.

import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { Session } from '@supabase/supabase-js'
import { button, signInId, useSession } from './session'
import { SignedInAs, SignIn } from './SignIn'

// itemId: the item's path on the site, like 'projects/homelab'.
// signInBelow: the window shows comments (a post), which have the sign-in
// form already.
export default function Likes({ itemId, signInBelow = false }: { itemId: string; signInBelow?: boolean }) {
  const [session, signInError] = useSession()
  if (session === undefined) return <p role="status">Loading likes…</p>

  // A different visitor needs a fresh button, even if the window stayed open.
  return (
    <>
      {!signInBelow && signInError && <p role="alert">{signInError}</p>}
      <LikeButton key={session?.user.id ?? 'visitor'} itemId={itemId} session={session} signInBelow={signInBelow} />
    </>
  )
}

function LikeButton({ itemId, session, signInBelow }: {
  itemId: string
  session: Session | null
  signInBelow: boolean
}) {
  const userId = session?.user.id
  const [count, setCount] = useState<number>()
  const [liked, setLiked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [notice, setNotice] = useState('')
  const [askSignIn, setAskSignIn] = useState(false)

  useEffect(() => {
    let current = true
    void (async () => {
      // Wait for both answers before enabling the button. A count by itself
      // can't tell us whether the visitor has already liked this item.
      const [counts, mine] = await Promise.all([
        supabase.rpc('like_counts'),
        userId ? supabase.from('likes').select('item_id').eq('item_id', itemId) : null,
      ])
      if (!current) return
      if (counts.error || mine?.error) {
        if (import.meta.env.DEV) console.error(counts.error ?? mine?.error)
        setLoadFailed(true)
        return
      }
      const row = (counts.data as { item_id: string; likes: number }[]).find((r) => r.item_id === itemId)
      setLiked(Boolean(mine?.data.length))
      setCount(Number(row?.likes ?? 0))
    })()
    return () => {
      current = false
    }
  }, [itemId, userId, attempt])

  const toggle = async () => {
    if (!userId) {
      // Under a post: scroll to the comments' sign-in form and put the
      // cursor on its first button. Elsewhere: show a sign-in form here.
      const below = signInBelow && document.getElementById(signInId(itemId))
      if (!below) {
        if (signInBelow) setNotice('Sign in below when the comments finish loading.')
        else setAskSignIn(true)
        return
      }
      setNotice('')
      below.scrollIntoView({ block: 'nearest' })
      below.querySelector('button')?.focus()
      return
    }
    setNotice('')
    setBusy(true)
    setError('')
    // The database fills in who you are; you only say what you liked.
    const { error } = liked
      ? await supabase.from('likes').delete().eq('item_id', itemId).eq('user_id', userId)
      : await supabase.from('likes').insert({ item_id: itemId })
    if (error) {
      if (import.meta.env.DEV) console.error(error)
      setError("Couldn't save your like. Try again.")
      setCount(undefined)
      setAttempt((n) => n + 1)
    } else {
      setNotice(liked ? 'Like removed.' : 'Like added.')
      setLiked(!liked)
      setCount((n) => (n ?? 0) + (liked ? -1 : 1))
    }
    setBusy(false)
  }

  return (
    <div className="my-4 space-y-3 border-t border-line pt-4">
      <button
        type="button"
        aria-label={count === undefined ? 'Like' : `${liked ? 'Liked' : 'Like'}, ${count} total`}
        aria-pressed={liked}
        disabled={busy || count === undefined}
        onClick={toggle}
        className="border border-line px-3 py-1 hover:bg-ink hover:text-paper aria-pressed:bg-ink aria-pressed:text-paper disabled:opacity-50"
      >
        {/* An ASCII heart, in the site's [bracket] style. Liked or not shows
            in the button's colours (aria-pressed), not the heart. */}
        <span aria-hidden="true">[&lt;3] </span>
        {liked ? 'Liked' : 'Like'}
        {count !== undefined && <span className="ml-2 text-xs">{count}</span>}
      </button>
      <span role="status" className="sr-only">{notice}</span>
      {loadFailed && (
        <div role="alert">
          Couldn't load likes.{' '}
          <button type="button" className={button} onClick={() => {
            setLoadFailed(false)
            setAttempt((n) => n + 1)
          }}>Retry loading likes</button>
        </div>
      )}
      {!signInBelow && session && <SignedInAs session={session} />}
      {error && <p role="alert">{error}</p>}
      {askSignIn && !session && (
        <>
          <p className="text-dim">Sign in to like this.</p>
          <SignIn onError={setError} />
        </>
      )}
    </div>
  )
}
