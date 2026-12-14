-- Likes and comments: likes on projects and posts, comments on posts.
--
-- Three tables:
--   items     the things that can be liked or commented on
--   likes     one per visitor per item
--   comments  on posts; anyone reads, you edit or delete your own
--
-- As with the guestbook, the rules live here in the database. The page only
-- shows the buttons; if it showed the wrong ones, these rules still say no.


-- ---------------------------------------------------------------------------
-- items: what can be liked. Likes and comments must point at a row here, so
-- nobody can like something that doesn't exist.
--
-- An item's id is its path on the site, without the first slash, so
-- 'projects/homelab' is the window at /projects/homelab.
--
-- New posts and projects need a row here too: add a new migration with an
-- insert, like the one at the end of this section.
create table public.items (
  id text primary key,
  kind text not null check (kind in ('project', 'post'))
);

revoke all on public.items from anon, authenticated;
grant select on public.items to anon, authenticated;
alter table public.items enable row level security;

create policy "Anyone can read items"
  on public.items for select
  to anon, authenticated
  using (true);

insert into public.items (id, kind) values
  ('projects/homelab', 'project'),
  ('projects/blog', 'project'),
  ('projects/this-site', 'project'),
  ('writing/separation-of-repo-and-state', 'post');


-- ---------------------------------------------------------------------------
-- likes: one per visitor per item (the primary key is the pair, so a second
-- like from the same visitor is refused).
create table public.likes (
  item_id text not null references public.items (id) on delete cascade,
  -- Filled in by the database from the signed-in visitor, like the
  -- guestbook's user_id.
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (item_id, user_id)
);

-- Lets "delete my account" find a visitor's likes quickly.
create index likes_user_id_idx on public.likes (user_id);

-- No update: a like is either there or not. To unlike, delete it.
revoke all on public.likes from anon, authenticated;
grant select, delete on public.likes to authenticated;
grant insert (item_id) on public.likes to authenticated;
alter table public.likes enable row level security;

-- Who liked what stays private: you can only see your own likes (to know
-- whether to show the button as liked). Everyone sees the totals, through
-- like_counts() below.
create policy "Visitors see their own likes"
  on public.likes for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Visitors add their own likes"
  on public.likes for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Visitors remove their own likes"
  on public.likes for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- The number of likes on each item, for everyone. "security definer" means
-- it runs with its owner's rights, so it can count rows the rules hide from
-- the visitor. It only ever returns counts, never who liked what.
-- `set search_path = ''` makes every name inside spell out its schema, so
-- nobody can trick it into using a different "likes" table.
create function public.like_counts()
returns table (item_id text, likes bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select item_id, count(*) from public.likes group by item_id;
$$;

revoke execute on function public.like_counts() from public;
grant execute on function public.like_counts() to anon, authenticated;


-- ---------------------------------------------------------------------------
-- comments: on posts only. Shown as soon as they're written; bad ones get
-- deleted in the dashboard, as with the guestbook.
create table public.comments (
  id bigint generated always as identity primary key,
  item_id text not null references public.items (id) on delete cascade,
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  message text not null check (char_length(trim(message)) between 1 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz
);

-- Comments are loaded per post, oldest first.
create index comments_item_id_idx on public.comments (item_id, created_at);
create index comments_user_id_idx on public.comments (user_id);

-- Keep updated_at current when a comment is edited. guestbook_touch() only
-- sets updated_at, so it works for this table too.
create trigger comments_touch
  before update on public.comments
  for each row execute function public.guestbook_touch();

-- As with the guestbook, visitors may only write `name` and `message` (and,
-- for a new comment, which post it's on). Who wrote it and when come from
-- the database.
revoke all on public.comments from anon, authenticated;
grant select on public.comments to anon, authenticated;
grant insert (item_id, name, message), update (name, message)
  on public.comments to authenticated;
grant delete on public.comments to authenticated;
alter table public.comments enable row level security;

create policy "Anyone can read comments"
  on public.comments for select
  to anon, authenticated
  using (true);

-- Your own comment, and only on a post (projects get likes, not comments).
create policy "Visitors comment on posts as themselves"
  on public.comments for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.items
      where items.id = item_id and items.kind = 'post'
    )
  );

create policy "Visitors edit their own comments"
  on public.comments for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Visitors delete their own comments"
  on public.comments for delete
  to authenticated
  using ((select auth.uid()) = user_id);
