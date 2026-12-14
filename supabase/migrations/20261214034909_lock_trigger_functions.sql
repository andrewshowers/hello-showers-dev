-- Trigger functions only run when a table changes; nobody needs to call them
-- directly. Postgres already refuses a direct call, but these functions sit in
-- the `public` schema, which Supabase's API exposes, so its security advisor
-- flags them. Take away the right to run them by hand, to keep that report
-- clean. The triggers still fire as before.
--
-- rls_auto_enable() comes from Supabase itself: it's the project option that
-- turns Row Level Security on for every new table. It only exists in the
-- hosted project, not in a fresh database built from these files (like the
-- one the tests use), so only touch it if it's there. (This file was changed
-- after it ran on the live database, to add that check. The live database
-- doesn't run a migration twice, so the change only affects fresh databases.)
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end
$$;
revoke execute on function public.guestbook_touch() from public, anon, authenticated;
