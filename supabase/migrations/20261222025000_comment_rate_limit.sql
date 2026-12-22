-- Five new comments per account in any ten minutes, across all posts.
-- Keep the times separately so deleting a comment can't free up a place.
-- This schema isn't exposed by the API.
create schema comment_limits;
revoke all on schema comment_limits from public, anon, authenticated;

-- One row per commenter, newest time first. Deleting the account removes it.
create table comment_limits.recent (
  user_id uuid primary key references auth.users (id) on delete cascade,
  posted_at timestamptz[] not null
);
revoke all on comment_limits.recent from public, anon, authenticated;
alter table comment_limits.recent enable row level security;

-- Only the trigger needs access to the private table.
create function comment_limits.record_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- The first comment creates the row. On a conflict Postgres locks the
  -- account's row before checking the condition, so simultaneous requests
  -- take turns. Read the clock after waiting and keep just five times.
  insert into comment_limits.recent as recent (user_id, posted_at)
  values (new.user_id, array[clock_timestamp()])
  on conflict (user_id) do update
    set posted_at = array_prepend(clock_timestamp(), recent.posted_at[1:4])
    where recent.posted_at[5] is null
       or recent.posted_at[5] <= clock_timestamp() - interval '10 minutes';

  -- If the fifth time was too recent, nothing changed. Raising an error
  -- rolls back the comment too. The form recognizes the HTTP 429 code.
  if not found then
    raise sqlstate 'PT429' using message = 'Comment limit reached';
  end if;
  return new;
end;
$$;
revoke execute on function comment_limits.record_comment() from public, anon, authenticated;

-- Count only actual inserts. Editing a comment doesn't use a place.
create trigger comments_rate_limit
  after insert on public.comments
  for each row execute function comment_limits.record_comment();

-- Include recent comments already on the site when this migration runs.
insert into comment_limits.recent (user_id, posted_at)
select user_id, (array_agg(created_at order by created_at desc))[1:5]
from public.comments
where created_at > now() - interval '10 minutes'
group by user_id;
