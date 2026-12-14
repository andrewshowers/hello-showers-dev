-- The guestbook: one entry per visitor, readable by anyone.
--
-- Run this once in the Supabase dashboard (SQL Editor), or let a tool apply
-- it. Files in this folder run in order, oldest first; to change the table
-- later, add a new file instead of editing this one.

create table public.guestbook (
  id bigint generated always as identity primary key,
  -- Who wrote it. Filled in by the database from the signed-in visitor, and
  -- unique, so each account has at most one entry. Deleting the account
  -- deletes the entry.
  user_id uuid not null unique default auth.uid()
    references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  message text not null check (char_length(trim(message)) between 1 and 280),
  created_at timestamptz not null default now(),
  updated_at timestamptz
);

-- Keep updated_at current when an entry is edited.
create function public.guestbook_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger guestbook_touch
  before update on public.guestbook
  for each row execute function public.guestbook_touch();

-- Who may use the table at all. Supabase has two roles for visitors:
-- `anon` (not signed in) and `authenticated` (signed in). Visitors may only
-- write `name` and `message`; the id, owner, and dates come from the database,
-- so nobody can post as someone else or backdate an entry.
revoke all on public.guestbook from anon, authenticated;
grant select on public.guestbook to anon, authenticated;
grant insert (name, message), update (name, message)
  on public.guestbook to authenticated;
grant delete on public.guestbook to authenticated;

-- Row Level Security: rules checked for every row. With it on, a row is
-- hidden and can't be changed unless a policy below allows it.
alter table public.guestbook enable row level security;

create policy "Anyone can read entries"
  on public.guestbook for select
  to anon, authenticated
  using (true);

-- (select auth.uid()) is the signed-in visitor's id. Wrapping it in a select
-- lets Postgres work it out once per query instead of once per row.
create policy "Visitors add their own entry"
  on public.guestbook for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Visitors edit their own entry"
  on public.guestbook for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Visitors delete their own entry"
  on public.guestbook for delete
  to authenticated
  using ((select auth.uid()) = user_id);
