// The Guestbook window: anyone can read it; sign in (with GitHub, or a code
// sent by email) to write one entry, then edit or delete it.
//
// The rules about who may do what live in the database, not here (see
// supabase/migrations). This file only shows the right buttons; if it showed
// the wrong ones, the database would still refuse.

import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

type Entry = {
  id: number
  user_id: string
  name: string
  message: string
  created_at: string
  updated_at: string | null
}

// Limits from the database table, repeated here to stop the form early.
const NAME_MAX = 60
const MESSAGE_MAX = 280

const field =
  'w-full border border-line bg-paper px-2 py-1.5 text-ink placeholder:text-dim focus-visible:outline-offset-0'
const button =
  'border border-line px-3 py-1 hover:bg-ink hover:text-paper disabled:cursor-default disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-inherit'

export default function Guestbook() {
  const navigate = useNavigate()
  // undefined: still finding out. null: signed out.
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [entries, setEntries] = useState<Entry[] | undefined>(undefined)
  const [error, setError] = useState('')

  // Who is signed in. When GitHub (or the link in a sign-in email) sends a
  // visitor back here, the address has a one-time ?code=... that the
  // Supabase client swaps for a session as it starts up; getSession() waits
  // for that. Then tidy the address.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      if (params.has('error_description')) setError(`Sign-in didn't work: ${params.get('error_description')}`)
      if (params.has('code') || params.has('error')) navigate('/guestbook', { replace: true })
    })
    // Keep up with signing in and out (in this tab or another).
    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => setSession(newSession))
    return () => data.subscription.unsubscribe()
  }, [navigate])

  // Load the entries again, after saving or deleting.
  const load = async () => {
    const { data, error } = await supabase
      .from('guestbook')
      .select('id, user_id, name, message, created_at, updated_at')
      .order('created_at', { ascending: false })
    if (error) setError(`Couldn't load the guestbook: ${error.message}`)
    else setEntries(data)
  }
  // Load the entries when the window opens.
  useEffect(() => {
    supabase
      .from('guestbook')
      .select('id, user_id, name, message, created_at, updated_at')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) setError(`Couldn't load the guestbook: ${error.message}`)
        else setEntries(data)
      })
  }, [])

  const userId = session?.user.id
  const mine = entries?.find((entry) => entry.user_id === userId)

  return (
    <div className="space-y-5">
      <p>
        Say hi. Sign in with GitHub or your email to leave one message. You can edit or delete it
        later. Your email is never shown.
      </p>

      {error && (
        <p role="alert" className="border border-line px-2 py-1.5">
          {error}
        </p>
      )}

      {session === undefined ? null : session ? (
        <EntryForm
          key={mine?.id ?? 'new'}
          session={session}
          mine={mine}
          onSaved={load}
          onError={setError}
        />
      ) : (
        <SignIn onError={setError} />
      )}

      <section aria-labelledby="guestbook-entries">
        <h3 id="guestbook-entries">
          Visitor log{entries ? ` (${entries.length})` : ''}
        </h3>
        {entries === undefined ? (
          // If loading failed, offer to try again instead of "Loading…" forever.
          error ? (
            <button className={button} onClick={() => { setError(''); void load() }}>Retry loading entries</button>
          ) : <p role="status" className="text-dim">Loading entries…</p>
        ) : entries.length === 0 ? (
          <p className="text-dim">Nobody yet. Be the first.</p>
        ) : (
          <ul className="border-t border-line">
            {entries.map((entry) => (
              <li key={entry.id} className="border-b border-line py-4 wrap-anywhere">
                <p className="flex flex-wrap justify-between gap-2 text-xs">
                  <span className="font-medium"><span aria-hidden="true" className="text-dim">&gt; </span>{entry.name}</span>
                  <span className="text-dim">
                    {/* The date only, as YYYY-MM-DD. */}
                    {entry.created_at.slice(0, 10)}
                    {entry.updated_at && ' (edited)'}
                  </span>
                </p>
                {/* React shows this as plain text, so HTML in a message can't run. */}
                <p className="mb-0! whitespace-pre-line border-l border-line pl-3">{entry.message}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

// Where sign-in sends the visitor back to: this window.
const returnTo = () => `${window.location.origin}/guestbook`

// The two ways to sign in. Both end with the same kind of Supabase session,
// so the rest of the guestbook doesn't care which one was used.
function SignIn({ onError }: { onError: (message: string) => void }) {
  // The address the code was sent to. Empty: no code sent yet.
  const [sentTo, setSentTo] = useState('')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)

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
    else setSentTo(address)
    setBusy(false)
  }

  // Email, step 2: type the code. (Clicking the link instead works like
  // coming back from GitHub, and needs no code.) When it works, the session
  // changes and the Guestbook swaps this form for the entry form.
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
        <p>
          We sent a code to {sentTo}. Type it here, or open the link in the email in this browser.
        </p>
        <label className="block">
          <span className="mb-1 block text-[11px] tracking-[0.12em] text-dim uppercase">Code</span>
          <input
            className={`${field} max-w-40 tracking-[0.3em]`}
            value={code}
            required
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            // Keep digits only, so a pasted "123 456" still works.
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
          />
        </label>
        <div className="flex flex-wrap gap-3">
          <button type="submit" className={button} disabled={busy || code.length !== 6}>
            Sign in
          </button>
          <button type="button" className="underline hover:text-ink" onClick={() => { setSentTo(''); setCode('') }}>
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

// The form for writing, editing or deleting your own entry.
function EntryForm({
  session,
  mine,
  onSaved,
  onError,
}: {
  session: Session
  mine: Entry | undefined
  onSaved: () => Promise<void>
  onError: (message: string) => void
}) {
  // GitHub gives Supabase the visitor's name and username; start with one.
  // Email sign-ins have neither, so their name box starts empty.
  const meta = session.user.user_metadata
  const [name, setName] = useState<string>(mine?.name ?? meta.full_name ?? meta.user_name ?? '')
  const [message, setMessage] = useState(mine?.message ?? '')
  const [busy, setBusy] = useState(false)

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    onError('')
    const values = { name: name.trim(), message: message.trim() }
    // New entry: insert. The database fills in who wrote it.
    // Existing one: update it. The rules only let you change your own.
    const { error } = mine
      ? await supabase.from('guestbook').update(values).eq('id', mine.id)
      : await supabase.from('guestbook').insert(values)
    if (error) onError(`Couldn't save: ${error.message}`)
    else await onSaved()
    setBusy(false)
  }

  const remove = async () => {
    if (!mine || !window.confirm('Delete your guestbook entry?')) return
    setBusy(true)
    onError('')
    const { error } = await supabase.from('guestbook').delete().eq('id', mine.id)
    if (error) onError(`Couldn't delete: ${error.message}`)
    else await onSaved()
    setBusy(false)
  }

  const blank = name.trim() === '' || message.trim() === ''

  return (
    <form onSubmit={save} className="space-y-3">
      <p className="text-dim">
        Signed in as {meta.user_name ? `@${meta.user_name}` : session.user.email}.{' '}
        <button type="button" className="underline hover:text-ink" onClick={() => supabase.auth.signOut()}>
          Sign out
        </button>
      </p>
      <label className="block">
        <span className="mb-1 block text-[11px] tracking-[0.12em] text-dim uppercase">Name</span>
        <input
          className={field}
          value={name}
          maxLength={NAME_MAX}
          required
          autoComplete="nickname"
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label className="block">
        <span className="mb-1 flex justify-between text-[11px] tracking-[0.12em] text-dim uppercase">
          <span>Message</span>
          <span aria-hidden="true">
            {message.length}/{MESSAGE_MAX}
          </span>
        </span>
        <textarea
          className={`${field} min-h-24 resize-y`}
          value={message}
          maxLength={MESSAGE_MAX}
          required
          onChange={(event) => setMessage(event.target.value)}
        />
      </label>
      <div className="flex gap-3">
        <button type="submit" className={button} disabled={busy || blank}>
          {mine ? 'Save changes' : 'Sign the guestbook'}
        </button>
        {mine && (
          <button type="button" className={button} disabled={busy} onClick={remove}>
            Delete my entry
          </button>
        )}
      </div>
    </form>
  )
}
