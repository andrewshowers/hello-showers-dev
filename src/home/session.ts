// Who is signed in, and small helpers shared by the guestbook, likes, and
// comments. (The sign-in form itself is in SignIn.tsx: React's fast refresh
// works best when a .tsx file only exports components.)
//
// Supabase keeps the session in the browser, so every part of the page that
// asks gets the same answer.

import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

// Tailwind classes for form fields and buttons, shared by the forms.
// Fields use 16px text, so iPhones don't zoom in on a tapped field, and 14px
// only on a wide window with a mouse or trackpad (not touch, even if wide).
// Their border is --color-field, which is easy to see.
export const field =
  'w-full border border-field bg-paper px-2 py-1.5 text-base text-ink mouse:text-sm placeholder:text-dim focus-visible:outline-offset-0'
export const button =
  'border border-line px-3 py-1 hover:bg-ink hover:text-paper disabled:cursor-default disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-inherit'

// Who is signed in: undefined while finding out, null when signed out.
// Also returns an error message if a sign-in just failed.
//
// When GitHub (or the link in a sign-in email) sends a visitor back, the
// address has a one-time ?code=... that the Supabase client swaps for a
// session as it starts up; getSession() waits for that. Then tidy the address.
export function useSession() {
  const navigate = useNavigate()
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [error, setError] = useState('')
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      if (params.has('error_description')) setError(`Sign-in didn't work: ${params.get('error_description')}`)
      if (params.has('code') || params.has('error')) navigate(window.location.pathname, { replace: true })
    })
    // Keep up with signing in and out (in this tab or another).
    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => setSession(newSession))
    return () => data.subscription.unsubscribe()
  }, [navigate])
  return [session, error] as const
}

// A name to start a form with: GitHub gives Supabase the visitor's name and
// username. Email sign-ins have neither, so it's empty for them.
export function suggestedName(session: Session): string {
  const meta = session.user.user_metadata
  return meta.full_name ?? meta.user_name ?? ''
}

// The id of the sign-in area that Comments shows under a post. The like
// button above it jumps there, so a post window has one sign-in form, not two.
export const signInId = (itemId: string) => `sign-in-${itemId}`
