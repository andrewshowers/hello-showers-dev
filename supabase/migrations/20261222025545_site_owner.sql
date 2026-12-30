-- Keep the mapping outside the API. Leave it empty until the old client
-- has been replaced and visitor access to both user_id columns is gone.
create schema site_identity;
revoke all on schema site_identity from public, anon, authenticated;

create table site_identity.site_owner (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null references auth.users (id) on delete cascade
);
revoke all on site_identity.site_owner from public, anon, authenticated;
alter table site_identity.site_owner enable row level security;

-- These read-only views use their creator's permissions to compare IDs
-- privately. Only project fields already public on every message. auth.uid()
-- still identifies the caller. No visitor-supplied name can earn a badge.
create view public.comment_messages with (security_barrier = true) as
select id, item_id, name, message, created_at, updated_at,
       user_id is not distinct from (select auth.uid()) as is_mine,
       user_id is not distinct from (select user_id from site_identity.site_owner) as is_owner
from public.comments;

create view public.guestbook_messages with (security_barrier = true) as
select id, name, message, created_at, updated_at,
       user_id is not distinct from (select auth.uid()) as is_mine,
       user_id is not distinct from (select user_id from site_identity.site_owner) as is_owner
from public.guestbook;

-- Supabase can grant write privileges on new views by default.
revoke all on public.comment_messages, public.guestbook_messages from public, anon, authenticated;
grant select on public.comment_messages, public.guestbook_messages to anon, authenticated;
