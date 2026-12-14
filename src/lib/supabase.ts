// The Supabase client: how the browser talks to the database and sign-in.
// Docs: https://supabase.com/docs/reference/javascript/introduction
//
// Both values below are public on purpose. Every visitor's browser gets them,
// so they are not secrets. What keeps the data safe is Row Level Security:
// rules in the database that decide who can read and write each row (see
// supabase/migrations). The project's secret key is never used in this repo.
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://mluvcaqjphtgvqnzttob.supabase.co'
const supabasePublishableKey = 'sb_publishable_hA2W-6WQmrAl7aqBk82E9Q_sIDlZve3'

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    // PKCE: after signing in, GitHub sends the visitor back with a one-time
    // code, not the login itself, so the address bar never holds a token.
    flowType: 'pkce',
  },
})
