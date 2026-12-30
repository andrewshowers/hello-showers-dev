// The Guestbook window: anyone can read it; sign in (with GitHub, or a code
// sent by email) to write one entry, then edit or delete it.
//
// The rules about who may do what live in the database, not here (see
// supabase/migrations). This file only shows the right buttons; if it showed
// the wrong ones, the database would still refuse.

import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { useDraft } from './drafts'
import { button, field, suggestedName, useSession } from './session'
import { SignedInAs, SignIn } from './SignIn'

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

export default function Guestbook() {
  // undefined: still finding out. null: signed out. (See session.ts.)
  const [session, signInError] = useSession()
  const [entries, setEntries] = useState<Entry[] | undefined>(undefined)
  const [error, setError] = useState('')

  const [loadFailed, setLoadFailed] = useState(false)
  const [revision, setRevision] = useState(0)
  const [notice, setNotice] = useState('')
  const logHeading = useRef<HTMLHeadingElement>(null)

  const refresh = () => {
    // The old entries may point to the wrong form after a save or deletion.
    setEntries(undefined)
    setLoadFailed(false)
    setRevision((n) => n + 1)
    // This heading stays in place when the form or retry button disappears.
    logHeading.current?.focus()
  }

  useEffect(() => {
    let current = true
    supabase
      .from('guestbook')
      .select('id, user_id, name, message, created_at, updated_at')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!current) return
        if (error) {
          if (import.meta.env.DEV) console.error(error)
          setLoadFailed(true)
        } else setEntries(data)
      })
    return () => {
      current = false
    }
  }, [revision])

  const userId = session?.user.id
  const mine = entries?.find((entry) => entry.user_id === userId)

  return (
    <div className="space-y-5">
      <p>
        Say hi. Sign in with GitHub or your email to leave one message. You can edit or delete it
        later. Your email is never shown.
      </p>

      {/* signInError: a sign-in that failed on the way back from GitHub or
          an email link. */}
      {(error || signInError) && (
        <p role="alert" className="border border-line px-2 py-1.5">
          {error || signInError}
        </p>
      )}

      {session === undefined ? null : session ? (
        <>
          <SignedInAs session={session} />
          {entries && (
            <EntryForm
              key={session.user.id}
              session={session}
              mine={mine}
              onSaved={(message) => { setNotice(message); refresh() }}
              onError={setError}
              onStart={() => { setNotice(''); setError('') }}
            />
          )}
        </>
      ) : (
        <SignIn onError={setError} />
      )}

      <span role="status" className="sr-only">{notice}</span>
      <section aria-labelledby="guestbook-entries">
        <h3 id="guestbook-entries" ref={logHeading} tabIndex={-1}>
          Visitor log{entries ? ` (${entries.length})` : ''}
        </h3>
        {loadFailed ? (
          <div role="alert">
            Couldn't load the guestbook.{' '}
            <button type="button" className={button} onClick={refresh}>Retry loading entries</button>
          </div>
        ) : entries === undefined ? (
          <p role={notice ? undefined : "status"} className="text-dim">Loading entries…</p>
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
                    <time dateTime={entry.created_at}>{entry.created_at.slice(0, 10)}</time>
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

// The form for writing, editing or deleting your own entry.
function EntryForm({
  session,
  mine,
  onStart,
  onSaved,
  onError,
}: {
  session: Session
  mine: Entry | undefined
  onStart: () => void
  onSaved: (message: string) => void
  onError: (message: string) => void
}) {
  // What's typed is kept if the window closes before it's saved (drafts.ts).
  // Each visitor has one entry, so one draft covers writing and editing it.
  const [draft, setDraft, forgetDraft] = useDraft(`guestbook:${session.user.id}`, {
    name: mine?.name ?? suggestedName(session),
    message: mine?.message ?? '',
  })
  const { name, message } = draft
  const [busy, setBusy] = useState(false)

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    onStart()
    const values = { name: name.trim(), message: message.trim() }
    // New entry: insert. The database fills in who wrote it.
    // Existing one: update it. The rules only let you change your own.
    const { error } = mine
      ? await supabase.from('guestbook').update(values).eq('id', mine.id)
      : await supabase.from('guestbook').insert(values)
    setBusy(false)
    if (error) {
      if (import.meta.env.DEV) console.error(error)
      return onError("Couldn't save your entry. Try again.")
    }
    forgetDraft()
    onSaved('Entry saved.')
  }

  const remove = async () => {
    if (!mine || !window.confirm('Delete your guestbook entry?')) return
    setBusy(true)
    onStart()
    const { error } = await supabase.from('guestbook').delete().eq('id', mine.id)
    setBusy(false)
    if (error) {
      if (import.meta.env.DEV) console.error(error)
      return onError("Couldn't delete your entry. Try again.")
    }
    forgetDraft()
    onSaved('Entry deleted.')
  }

  const blank = name.trim() === '' || message.trim() === ''

  return (
    <form onSubmit={save} className="space-y-3">
      <label className="block">
        <span className="mb-1 block text-[11px] tracking-[0.12em] text-dim uppercase">Name</span>
        <input
          className={field}
          value={name}
          maxLength={NAME_MAX}
          required
          autoComplete="nickname"
          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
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
          onChange={(event) => setDraft({ ...draft, message: event.target.value })}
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
