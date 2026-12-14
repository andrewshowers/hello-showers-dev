// The like button for a project or post. Anyone sees the count; signing in
// lets you like it (once) or take your like back.
//
// The rules are in the database (supabase/migrations/*_likes_and_comments.sql):
// you can only see and change your own likes, and the totals come from the
// like_counts() function, which never says who liked what.

import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { signInId, useSession } from './session'
import { SignIn } from './SignIn'

// itemId: the item's path on the site, like 'projects/homelab'.
// signInBelow: the window shows comments (a post), which have the sign-in
// form already.
export default function Likes({ itemId, signInBelow = false }: { itemId: string; signInBelow?: boolean }) {
  const [session] = useSession()
  const userId = session?.user.id
  const [count, setCount] = useState<number | undefined>(undefined)
  const [liked, setLiked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // Signed out and pressed the button: show the sign-in form.
  const [askSignIn, setAskSignIn] = useState(false)

  // The count, and whether you've liked it. Runs again when you sign in or out.
  useEffect(() => {
    let current = true // ignore answers that arrive after the window closed
    void (async () => {
      const counts = await supabase.rpc('like_counts')
      if (!current) return
      if (counts.error) return setError(`Couldn't load likes: ${counts.error.message}`)
      const row = (counts.data as { item_id: string; likes: number }[]).find((r) => r.item_id === itemId)
      setCount(row ? Number(row.likes) : 0)
      if (!userId) return setLiked(false)
      // The rules only return your own likes, so this asks "have I liked it?"
      const mine = await supabase.from('likes').select('item_id').eq('item_id', itemId)
      if (current && !mine.error) setLiked(mine.data.length > 0)
    })()
    return () => {
      current = false
    }
  }, [itemId, userId])

  const toggle = async () => {
    if (!userId) {
      // Under a post: scroll to the comments' sign-in form and put the
      // cursor on its first button. Elsewhere: show a sign-in form here.
      const below = signInBelow && document.getElementById(signInId(itemId))
      if (!below) return setAskSignIn(true)
      below.scrollIntoView({ block: 'nearest' })
      below.querySelector('button')?.focus()
      return
    }
    setBusy(true)
    setError('')
    // The database fills in who you are; you only say what you liked.
    const { error } = liked
      ? await supabase.from('likes').delete().eq('item_id', itemId).eq('user_id', userId)
      : await supabase.from('likes').insert({ item_id: itemId })
    if (error) setError(`Couldn't save that: ${error.message}`)
    else {
      setLiked(!liked)
      setCount((n) => (n ?? 0) + (liked ? -1 : 1))
    }
    setBusy(false)
  }

  return (
    <div className="my-4 space-y-3 border-t border-line pt-4">
      <button
        type="button"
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
