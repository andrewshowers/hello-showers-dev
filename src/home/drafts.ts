// Unsent text in the comment and guestbook forms, kept while the page is open.
//
// Closing a window removes its form from the page, and React forgets what the
// form held. There are many ways to close a window (Esc, the × button, a click
// on the background, a swipe on phones, a link to another section), so rather
// than guard each one, the forms keep a copy of what's typed here, outside
// React. Opening the window again picks the copy back up.
//
// It's only a variable in this file, so a reload starts fresh, and nothing is
// written to the browser's storage or the database.

import { useState } from 'react'
import { supabase } from '../lib/supabase'

// Keyed by where the text belongs, including the account and post or entry.
const drafts = new Map<string, unknown>()

// Signing out (in this tab or another) forgets everything: the next person to
// use this browser shouldn't find someone else's half-written message.
let visitor: string | undefined
supabase.auth.onAuthStateChange((_event, session) => {
  if (!session || visitor !== session.user.id) drafts.clear()
  visitor = session?.user.id
})

// Like useState, but the value outlives the component: it starts from the
// kept copy if there is one, and every change updates that copy.
// forget() drops the copy (after saving, say) and shows `next` instead.
export function useDraft<T>(key: string, start: T) {
  const read = () => drafts.has(key) ? drafts.get(key) as T : start
  const [value, setValue] = useState<T>(read)
  // The comments list stays mounted while the session changes.
  const [previousKey, setPreviousKey] = useState(key)
  if (previousKey !== key) {
    setPreviousKey(key)
    setValue(read)
  }
  const change = (next: T) => {
    drafts.set(key, next)
    setValue(next)
  }
  const forget = (next: T = value) => {
    drafts.delete(key)
    setValue(next)
  }
  return [value, change, forget] as const
}
