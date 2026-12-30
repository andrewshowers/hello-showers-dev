// Playwright serves this module in place of src/lib/supabase.ts. Each page
// starts with empty tables unless a test supplies rows.
// The real database rules have their own pgTAP tests.
const tables = {
  guestbook: [], comments: [], likes: [],
  ...JSON.parse(sessionStorage.getItem('tables') ?? '{}'),
}
const listeners = new Set()
let session = null

function signInAs(visitor) {
  session = visitor
  for (const listener of listeners) listener('change', session)
  return { error: null }
}

// Simulate a different account signing in from another tab.
window.addEventListener('switch-account', () => {
  signInAs({ user: { id: 'second', user_metadata: { user_name: 'another' } } })
})

export const supabase = {
  auth: {
    getSession: async () => ({ data: { session } }),
    onAuthStateChange(listener) {
      listeners.add(listener)
      return { data: { subscription: { unsubscribe: () => listeners.delete(listener) } } }
    },
    signInWithOtp: async ({ options }) => {
      if (options.emailRedirectTo !== location.href) throw Error('Wrong return window')
      return { error: null }
    },
    verifyOtp: async () => signInAs({ user: { id: 'visitor', user_metadata: { user_name: 'reader' } } }),
    signOut: async () => signInAs(null),
  },
  rpc: async () => ({ data: tables.likes.map(({ item_id }) => ({ item_id, likes: 1 })) }),
  from(resource) {
    const view = { comment_messages: 'comments', guestbook_messages: 'guestbook' }[resource]
    const table = view ?? resource
    let badge = false
    const rows = tables[table]
    const filters = []
    let action = 'read'
    let values
    // Collect the query first. Supabase runs it when the page awaits it.
    return {
      select(columns) {
        if (view && columns.includes('user_id')) throw Error('Private field')
        badge = view && columns.includes('is_owner')
        return this
      },
      order() { return this },
      eq(key, value) { filters.push(row => row[key] === value); return this },
      insert(input) { action = 'insert'; values = input; return this },
      update(input) { action = 'update'; values = input; return this },
      delete() { action = 'delete'; return this },
      then(done) {
        if (sessionStorage.getItem('offline') === table) return done({ error: { message: 'Offline' } })
        const matches = rows.filter(row => filters.every(test => test(row)))
        if (view) {
          if (action !== 'read') throw Error('Read-only view')
          if (badge && sessionStorage.getItem('badgeOffline')) return done({ error: { message: 'Badge unavailable' } })
          const data = matches.map(({ user_id, is_owner, ...message }) => ({
            ...message, is_mine: !!session && session.user.id === user_id,
            ...(badge ? { is_owner: is_owner === true } : {}),
          }))
          return done({ data, error: null })
        }
        if (action === 'insert') {
          if (table === 'comments' && sessionStorage.getItem('commentLimit')) {
            return done({ error: { code: 'PT429' } })
          }
          rows.push({ ...values, id: rows.length + 1, user_id: session.user.id, created_at: new Date().toISOString() })
        }
        if (action === 'update') matches.forEach(row => Object.assign(row, values))
        if (action === 'delete') matches.forEach(row => rows.splice(rows.indexOf(row), 1))
        return done({ data: structuredClone(matches), error: null })
      },
    }
  },
}
