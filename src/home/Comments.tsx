// Comments on a post. Anyone can read them. Sign in to write a comment
// and edit or delete your own.
//
// The database enforces the posting limit across all posts.

import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { useDraft } from './drafts'
import { button, field, signInId, suggestedName, useSession } from './session'
import { SignedInAs, SignIn } from './SignIn'

type Comment = {
  id: number
  user_id: string
  name: string
  message: string
  created_at: string
  updated_at: string | null
}

// Limits from the database table, repeated here to stop the form early.
const NAME_MAX = 60
const MESSAGE_MAX = 1000

const columns = 'id, user_id, name, message, created_at, updated_at'

// The start of a comment, to tell its Edit and Delete buttons apart for
// screen readers: "Edit comment: Hello there". The buttons only show on your
// own comments, so the name alone wouldn't say which one.
const SNIPPET_MAX = 40
function snippet(message: string) {
  const firstLine = message.trim().split('\n')[0]
  return firstLine.length > SNIPPET_MAX ? `${firstLine.slice(0, SNIPPET_MAX).trimEnd()}…` : firstLine
}

// itemId: the post's path on the site, like 'writing/separation-of-repo-and-state'.
export default function Comments({ itemId }: { itemId: string }) {
  const [session, signInError] = useSession()
  const [comments, setComments] = useState<Comment[] | undefined>(undefined)
  const [error, setError] = useState('')
  // The comment being edited, if any. Kept like the text (drafts.ts), so
  // closing the window halfway through an edit and opening it again carries on.
  const [editing, setEditing, forgetEditing] = useDraft<number | null>(`editing:${session?.user.id}:${itemId}`, null)

  const [revision, setRevision] = useState(0)
  const [loadFailed, setLoadFailed] = useState(false)
  const [notice, setNotice] = useState('')

  // Edit, Cancel, Save changes and Delete all remove the button that was
  // pressed, and the browser would drop keyboard focus back to the top of
  // the page. These say where focus goes next instead. Only those buttons
  // set them, so nothing moves on page load or when the list refreshes.
  const heading = useRef<HTMLHeadingElement>(null)
  // The comment whose Edit button should get focus when it's back.
  const focusEditButton = useRef<number | null>(null)
  const stopEditing = (comment: Comment) => {
    focusEditButton.current = comment.id
    forgetEditing(null)
  }

  // Opening, retrying and refreshing after a change all use the same query.
  const refresh = () => {
    setLoadFailed(false)
    setRevision((n) => n + 1)
  }

  useEffect(() => {
    let current = true
    supabase
      .from('comments')
      .select(columns)
      .eq('item_id', itemId)
      .order('created_at')
      .order('id')
      .then(({ data, error }) => {
        if (!current) return
        if (error) {
          if (import.meta.env.DEV) console.error(error)
          setLoadFailed(true)
        } else setComments(data)
      })
    return () => {
      current = false
    }
  }, [itemId, revision])

  const saved = (message: string) => {
    setNotice(message)
    refresh()
  }

  const remove = async (comment: Comment) => {
    if (!window.confirm('Delete your comment?')) return
    setError('')
    const { error } = await supabase.from('comments').delete().eq('id', comment.id)
    if (error) {
      if (import.meta.env.DEV) console.error(error)
      setError("Couldn't delete your comment. Try again.")
    } else {
      // The comment is gone, so start again from the top of the comments.
      heading.current?.focus()
      saved('Comment deleted.')
    }
  }

  return (
    <section aria-labelledby={`comments-${itemId}`} className="space-y-4">
      {/* tabIndex -1: focus can be moved here, but Tab skips it. */}
      <h3 id={`comments-${itemId}`} ref={heading} tabIndex={-1}>Comments{comments ? ` (${comments.length})` : ''}</h3>

      {(error || signInError) && (
        <p role="alert" className="border border-line px-2 py-1.5">
          {error || signInError}
        </p>
      )}

      <span role="status" className="sr-only">{notice}</span>
      {loadFailed && (
        <div role="alert">
          Couldn't load comments.{' '}
          <button type="button" className={button} onClick={refresh}>Retry loading comments</button>
        </div>
      )}

      {comments === undefined ? (
        loadFailed ? null : <p role="status" className="text-dim">Loading comments…</p>
      ) : comments.length === 0 ? (
        <p className="text-dim">No comments yet.</p>
      ) : (
        <ul className="border-t border-line">
          {comments.map((comment) => (
            <li key={comment.id} className="border-b border-line py-3 wrap-anywhere">
              {editing === comment.id && session && session.user.id === comment.user_id ? (
                <CommentForm
                  session={session}
                  itemId={itemId}
                  editing={comment}
                  onDone={() => { stopEditing(comment); saved('Comment updated.') }}
                  onCancel={() => stopEditing(comment)}
                  onError={setError}
                />
              ) : (
                <>
                  <p className="flex flex-wrap justify-between gap-2 text-xs">
                    <span className="font-medium">
                      <span aria-hidden="true" className="text-dim">&gt; </span>{comment.name}
                    </span>
                    <span className="text-dim">
                      {/* The date only, as YYYY-MM-DD, like the guestbook. */}
                      <time dateTime={comment.created_at}>{comment.created_at.slice(0, 10)}</time>
                      {comment.updated_at && ' (edited)'}
                    </span>
                  </p>
                  {/* React shows this as plain text, so HTML in a comment can't run. */}
                  <p className="mb-0! whitespace-pre-line border-l border-line pl-3">{comment.message}</p>
                  {/* Only on your own comments. (The database would refuse the
                      others anyway.) */}
                  {comment.user_id === session?.user.id && (
                    <p className="mt-2 mb-0! flex gap-3 text-xs">
                      <button
                        type="button"
                        className="underline hover:text-ink"
                        aria-label={`Edit comment: ${snippet(comment.message)}`}
                        // React calls this when the button appears. Coming
                        // back from editing this comment, focus it.
                        ref={(button) => {
                          if (button && focusEditButton.current === comment.id) {
                            focusEditButton.current = null
                            button.focus()
                          }
                        }}
                        onClick={() => setEditing(comment.id)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="underline hover:text-ink"
                        aria-label={`Delete comment: ${snippet(comment.message)}`}
                        onClick={() => remove(comment)}
                      >
                        Delete
                      </button>
                    </p>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {session === undefined ? null : session ? (
        <>
          <SignedInAs session={session} />
          <CommentForm key={`${session.user.id}:${itemId}`} session={session} itemId={itemId} onDone={() => saved('Comment posted.')} onError={setError} />
        </>
      ) : (
        // The post's only sign-in form: the like button above jumps here.
        <div id={signInId(itemId)} className="space-y-3">
          <p className="text-dim">Sign in to like this or leave a comment. Your email is never shown.</p>
          <SignIn onError={setError} />
        </div>
      )}
    </section>
  )
}

// The form for a new comment, or for editing one of yours.
function CommentForm({
  session,
  itemId,
  editing,
  onDone,
  onCancel,
  onError,
}: {
  session: Session
  itemId: string
  editing?: Comment
  onDone: () => void
  onCancel?: () => void
  onError: (message: string) => void
}) {
  // What's typed is kept if the window closes before it's sent (drafts.ts):
  // one draft per post for a new comment, and one per comment being edited.
  const [draft, setDraft, forgetDraft] = useDraft(
    editing ? `comment-edit:${session.user.id}:${editing.id}` : `comment:${session.user.id}:${itemId}`,
    { name: editing?.name ?? suggestedName(session), message: editing?.message ?? '' },
  )
  const { name, message } = draft
  const [busy, setBusy] = useState(false)
  const [rateLimited, setRateLimited] = useState(false)

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setRateLimited(false)
    onError('')
    const values = { name: name.trim(), message: message.trim() }
    // New comment: say which post it's on. The database fills in who wrote it.
    const { error } = editing
      ? await supabase.from('comments').update(values).eq('id', editing.id)
      : await supabase.from('comments').insert({ ...values, item_id: itemId })
    setBusy(false)
    if (error) {
      // Keep the draft and show the limit beside the form, even on long threads.
      if (error.code === 'PT429') return setRateLimited(true)
      if (import.meta.env.DEV) console.error(error)
      return onError("Couldn't save your comment. Try again.")
    }
    // Saved: forget the draft, and empty the box for the next comment.
    forgetDraft({ name, message: '' })
    onDone()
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
          <span>{editing ? 'Edit comment' : 'Comment'}</span>
          <span aria-hidden="true">
            {message.length}/{MESSAGE_MAX}
          </span>
        </span>
        <textarea
          // Editing starts here: the Edit button that opened this form is gone.
          autoFocus={editing !== undefined}
          className={`${field} min-h-24 resize-y`}
          value={message}
          maxLength={MESSAGE_MAX}
          required
          onChange={(event) => setDraft({ ...draft, message: event.target.value })}
        />
      </label>
      {rateLimited && (
        <p role="alert" className="border border-line px-2 py-1.5">
          You’ve posted 5 comments in the last 10 minutes. Please wait a few minutes and try again.
        </p>
      )}
      <div className="flex gap-3">
        <button type="submit" className={button} disabled={busy || blank}>
          {editing ? 'Save changes' : 'Post comment'}
        </button>
        {onCancel && (
          <button type="button" className={button} onClick={() => { forgetDraft(); onCancel() }}>
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}
