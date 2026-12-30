import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export type Message = {
  id: number
  name: string
  message: string
  created_at: string
  updated_at: string | null
  is_mine: boolean
  is_owner?: boolean
}

const fields = 'id, name, message, created_at, updated_at, is_mine'

// The guestbook shows newest first. Comments belong to one post, oldest first.
function readMessages(itemId: string | undefined, badge: boolean) {
  const view = supabase.from(itemId === undefined ? 'guestbook_messages' : 'comment_messages')
  const query = badge ? view.select(`${fields}, is_owner`) : view.select(fields)
  return itemId === undefined
    ? query.order('created_at', { ascending: false })
    : query.eq('item_id', itemId).order('created_at').order('id')
}

type Result = { viewer?: string; itemId?: string; rows: Message[] }

export function useMessages(viewer?: string, itemId?: string) {
  const [result, setResult] = useState<Result>()
  const [revision, setRevision] = useState(0)
  const [loadFailed, setLoadFailed] = useState(false)

  useEffect(() => {
    let current = true
    async function load() {
      // If the badge lookup fails, retry without it. Never request account IDs.
      let response = await readMessages(itemId, true)
      if (current && response.error) response = await readMessages(itemId, false)
      if (!current) return
      if (response.error) {
        if (import.meta.env.DEV) console.error(response.error)
        setLoadFailed(true)
      } else {
        setLoadFailed(false)
        setResult({ viewer, itemId, rows: response.data })
      }
    }
    void load()
    return () => { current = false }
  }, [itemId, revision, viewer])

  function refresh() {
    // The guestbook form depends on whether the visitor already has an entry.
    if (itemId === undefined) setResult(undefined)
    setLoadFailed(false)
    setRevision(n => n + 1)
  }

  // Don't show a previous visitor's edit controls after an account switch.
  const rows = result?.viewer === viewer && result?.itemId === itemId ? result?.rows : undefined
  return { rows, loadFailed, refresh }
}
