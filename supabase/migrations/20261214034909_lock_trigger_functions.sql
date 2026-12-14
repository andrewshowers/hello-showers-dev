-- Trigger functions only run when a table changes; nobody needs to call them
-- directly. Postgres already refuses a direct call, but these functions sit in
-- the `public` schema, which Supabase's API exposes, so its security advisor
-- flags them. Take away the right to run them by hand, to keep that report
-- clean. The triggers still fire as before.
--
-- rls_auto_enable() comes from Supabase itself: it's the project option that
-- turns Row Level Security on for every new table.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
revoke execute on function public.guestbook_touch() from public, anon, authenticated;
