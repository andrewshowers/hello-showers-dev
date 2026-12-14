// Compare the site's links with the local database built from the migrations.
// Node 24 can import these TypeScript files directly.
import { execFileSync } from 'node:child_process'
import { deepStrictEqual } from 'node:assert'
import { posts } from '../src/content/posts.ts'
import { projects } from '../src/content/projects.ts'

const expected = [
  ...posts.map(({ id }) => ({ id: `writing/${id}`, kind: 'post' })),
  ...projects.map(({ id }) => ({ id: `projects/${id}`, kind: 'project' })),
]

// The CLI uses the local stack by default, just like "supabase test db".
const result = execFileSync('supabase', ['db', 'query', 'select id, kind from public.items', '-o', 'json'], {
  encoding: 'utf8',
})
// Usually the CLI prints a plain list of rows. When it notices it's being run
// by an AI coding agent, it wraps them as { rows: [...], warning: ... }
// instead, so accept both.
const parsed = JSON.parse(result)
const rows = Array.isArray(parsed) ? parsed : parsed.rows
const byId = (a, b) => a.id.localeCompare(b.id)
deepStrictEqual(rows.sort(byId), expected.sort(byId), 'Check the items migration against src/content')
console.log(`All ${rows.length} posts and projects match public.items.`)
