-- See guestbook.test.sql for how we switch visitors.
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, aud, role, email) values
  ('00000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'a@test.invalid'),
  ('00000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'b@test.invalid');
insert into public.items (id, kind) values ('writing/another-post', 'post');

set local role anon;
select throws_ok(
  $$ select * from comment_limits.recent $$,
  '42501', null, 'Signed-out visitors cannot read posting times'
);

reset role;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$ select * from comment_limits.recent $$,
  '42501', null, 'Signed-in visitors cannot read posting times'
);
select throws_ok(
  $$ delete from comment_limits.recent $$,
  '42501', null, 'Visitors cannot clear the limit'
);

-- A posts four comments in a single request, then edits one.
insert into public.comments (item_id, name, message)
select 'writing/separation-of-repo-and-state', 'A', 'Comment ' || n
from generate_series(1, 4) as n;
update public.comments set message = 'Revised' where message = 'Comment 1';
select lives_ok(
  $$ insert into public.comments (item_id, name, message)
     values ('writing/another-post', 'A', 'Fifth') $$,
  'A can post five comments across posts, even with an edit'
);
select throws_ok(
  $$ insert into public.comments (item_id, name, message)
     values ('writing/another-post', 'A', 'Sixth') $$,
  'PT429', null, 'A sixth comment is refused'
);
select is((select count(*)::int from public.comments), 5, 'The refused comment was rolled back');

update public.comments set message = 'Edited at the limit' where message = 'Fifth';
select is(
  (select message from public.comments where item_id = 'writing/another-post'),
  'Edited at the limit', 'A can still edit at the limit'
);
delete from public.comments where user_id = auth.uid();
select throws_ok(
  $$ insert into public.comments (item_id, name, message)
     values ('writing/another-post', 'A', 'After deleting') $$,
  'PT429', null, 'Deleting all five comments does not reset the limit'
);

reset role;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}', true);
set local role authenticated;
select lives_ok(
  $$ insert into public.comments (item_id, name, message)
     values ('writing/another-post', 'B', 'Hello') $$,
  'B can still post'
);

-- Move just the oldest time outside the window without waiting ten minutes.
reset role;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);
update comment_limits.recent set posted_at[5] = now() - interval '11 minutes'
where user_id = auth.uid();
set local role authenticated;
select lives_ok(
  $$ insert into public.comments (item_id, name, message)
     values ('writing/another-post', 'A', 'After waiting') $$,
  'A comment older than ten minutes no longer counts'
);
select throws_ok(
  $$ insert into public.comments (item_id, name, message)
     values ('writing/another-post', 'A', 'Too soon') $$,
  'PT429', null, 'The other four comments still count'
);

reset role;
select is(
  (select cardinality(posted_at) from comment_limits.recent where user_id = auth.uid()),
  5, 'Only the last five times are kept'
);
delete from auth.users where id = auth.uid();
select is(
  (select count(*)::int from comment_limits.recent where user_id = auth.uid()),
  0, 'Deleting the account removes its posting times'
);

select * from finish();
rollback;
