// The sign-in form, and the "signed in as" line with its sign-out button.

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { button, field } from './session'

// "Signed in as @name. Sign out"
export function SignedInAs({ session }: { session: Session }) {
  const meta = session.user.user_metadata
  return (
    <p className="text-dim">
      Signed in as {meta.user_name ? `@${meta.user_name}` : session.user.email}.{' '}
      <button type="button" className="underline hover:text-ink" onClick={() => supabase.auth.signOut()}>
        Sign out
      </button>
    </p>
  )
}

// Where sign-in sends the visitor back to: the window they're in now (the
// guestbook, a post, a project). Supabase only allows addresses listed in
// its dashboard (Authentication → URL Configuration).
const returnTo = () => `${window.location.origin}${window.location.pathname}`

// The two ways to sign in. Both end with the same kind of Supabase session,
// so the rest of the site doesn't care which one was used.
export function SignIn({ onError }: { onError: (message: string) => void }) {
  // The address the code was sent to. Empty: no code sent yet.
  const [sentTo, setSentTo] = useState('')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)

  // Swapping one form for the other removes the button the visitor just
  // pressed, and the browser would drop keyboard focus back to the top of
  // the page. So after each swap, move focus to the new form's field.
  // The flag is only set by those buttons, so nothing moves on page load.
  const emailField = useRef<HTMLInputElement>(null)
  const codeField = useRef<HTMLInputElement>(null)
  const focusAfterSwap = useRef(false)
  useEffect(() => {
    if (!focusAfterSwap.current) return
    focusAfterSwap.current = false
    if (sentTo) codeField.current?.focus()
    else emailField.current?.focus()
  }, [sentTo])

  // Ties the "We sent a code to..." line to the code field, so a screen
  // reader reads it out when the field gets focus.
  const sentNoteId = useId()

  // GitHub: the browser leaves for GitHub and comes back with ?code=...
  const withGitHub = async () => {
    onError('')
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'github',
      options: { redirectTo: returnTo() },
    })
    if (error) onError(`Couldn't start sign-in: ${error.message}`)
  }

  // Email, step 1: Supabase emails a 6-digit code and a link (sent through
  // Resend). The first time, this also creates the visitor's account.
  const sendCode = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    onError('')
    const address = email.trim()
    const { error } = await supabase.auth.signInWithOtp({
      email: address,
      options: { emailRedirectTo: returnTo() },
    })
    if (error) onError(`Couldn't send the email: ${error.message}`)
    else {
      focusAfterSwap.current = true
      setSentTo(address)
    }
    setBusy(false)
  }

  // Email, step 2: type the code. (Clicking the link instead works like
  // coming back from GitHub, and needs no code.) When it works, the session
  // changes and whatever showed this form swaps it for what comes next.
  const checkCode = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    onError('')
    const { error } = await supabase.auth.verifyOtp({ email: sentTo, token: code, type: 'email' })
    if (error) onError(`That code didn't work: ${error.message}`)
    setBusy(false)
  }

  if (sentTo) {
    return (
      <form onSubmit={checkCode} className="space-y-3">
        <p id={sentNoteId}>
          We sent a code to {sentTo}. Type it here, or open the link in the email in this browser.
        </p>
        <label className="block">
          <span className="mb-1 block text-[11px] tracking-[0.12em] text-dim uppercase">Code</span>
          <input
            ref={codeField}
            aria-describedby={sentNoteId}
            className={`${field} max-w-40 tracking-[0.3em]`}
            value={code}
            required
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            // Keep digits only, so a pasted "123 456" still works.
            onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
          />
        </label>
        <div className="flex flex-wrap gap-3">
          <button type="submit" className={button} disabled={busy || code.length !== 6}>
            Sign in
          </button>
          <button
            type="button"
            className="underline hover:text-ink"
            onClick={() => {
              focusAfterSwap.current = true
              setSentTo('')
              setCode('')
            }}
          >
            Use a different email
          </button>
        </div>
      </form>
    )
  }

  return (
    <div className="space-y-3">
      <button type="button" className={button} onClick={withGitHub}>
        Sign in with GitHub
      </button>
      <form onSubmit={sendCode} className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-[11px] tracking-[0.12em] text-dim uppercase">
            Or sign in with email
          </span>
          <input
            ref={emailField}
            className={field}
            type="email"
            value={email}
            required
            autoComplete="email"
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <button type="submit" className={button} disabled={busy || email.trim() === ''}>
          Email me a code
        </button>
      </form>
    </div>
  )
}
