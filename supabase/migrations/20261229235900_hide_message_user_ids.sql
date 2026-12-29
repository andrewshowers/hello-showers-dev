-- Deploy the client that reads comment_messages and guestbook_messages
-- before applying this. Older tabs may need a reload.
-- Table-wide SELECT overrides narrower column grants. Remove it first.
revoke select on public.comments, public.guestbook from public, anon, authenticated;
revoke select (user_id) on public.comments from public, anon, authenticated;
revoke select (user_id) on public.guestbook from public, anon, authenticated;

-- Keep filtering by message ID for edits and deletes. The original RLS
-- policies still check the writer's account inside the database.
grant select (id, item_id, name, message, created_at, updated_at)
  on public.comments to anon, authenticated;
grant select (id, name, message, created_at, updated_at)
  on public.guestbook to anon, authenticated;
