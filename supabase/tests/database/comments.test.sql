-- Tests for the comments rules (supabase/migrations/*_likes_and_comments.sql).
-- How these tests work: see guestbook.test.sql.

begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, aud, role, email) values
  ('00000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'a@test.invalid'),
  ('00000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'b@test.invalid');

-- Act as B.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}', true);
set local role authenticated;

select lives_ok(
  $$ insert into public.comments (item_id, name, message)
     values ('writing/separation-of-repo-and-state', 'B', 'first from B') $$,
  'B can comment on a post'
);
select lives_ok(
  $$ insert into public.comments (item_id, name, message)
     values ('writing/separation-of-repo-and-state', 'B', 'second from B') $$,
  'B can comment more than once'
);
select throws_ok(
  $$ insert into public.comments (item_id, name, message)
     values ('projects/homelab', 'B', 'on a project') $$,
  '42501', null,
  'Nobody can comment on a project'
);

-- Act as a visitor who isn't signed in.
reset role;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
set local role anon;

select is((select count(*)::int from public.comments), 2, 'Anyone can read comments');
select throws_ok(
  $$ insert into public.comments (item_id, name, message)
     values ('writing/separation-of-repo-and-state', 'X', 'anon') $$,
  '42501', null,
  'Visitors who are not signed in cannot comment'
);

-- Act as A.
reset role;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$ insert into public.comments (item_id, user_id, name, message)
     values ('writing/separation-of-repo-and-state', '00000000-0000-0000-0000-00000000000b', 'A as B', 'spoof') $$,
  '42501', null,
  'A cannot comment as B'
);
select throws_ok(
  $$ insert into public.comments (item_id, name, message)
     values ('writing/made-up', 'A', 'hello') $$,
  '42501', null,
  'Nobody can comment on something that does not exist'
);
select lives_ok(
  $$ insert into public.comments (item_id, name, message)
     values ('writing/separation-of-repo-and-state', 'A', 'hello from A') $$,
  'A can comment on a post'
);
select throws_ok(
  $$ update public.comments set item_id = 'projects/homelab'
     where user_id = '00000000-0000-0000-0000-00000000000a' $$,
  '42501', null,
  'A cannot move their comment somewhere else'
);
select throws_ok(
  $$ update public.comments set message = repeat('x', 1001)
     where user_id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', null,
  'A comment over 1000 characters is refused'
);
select lives_ok(
  $$ update public.comments set message = 'edited by A'
     where user_id = '00000000-0000-0000-0000-00000000000a' $$,
  'A can edit their own comment'
);

-- A tries to change and delete B's comments. Not an error: the rules hide
-- B's rows from A's update and delete, so nothing changes.
update public.comments set message = 'hacked'
  where user_id = '00000000-0000-0000-0000-00000000000b';
delete from public.comments
  where user_id = '00000000-0000-0000-0000-00000000000b';

reset role;
select is(
  (select count(*)::int from public.comments
   where user_id = '00000000-0000-0000-0000-00000000000b' and message like '% from B'),
  2,
  'A could not edit or delete B''s comments'
);
select isnt(
  (select updated_at from public.comments where user_id = '00000000-0000-0000-0000-00000000000a'),
  null,
  'Editing a comment sets updated_at'
);

set local role authenticated;
delete from public.comments where user_id = '00000000-0000-0000-0000-00000000000a';
reset role;
select is(
  (select count(*)::int from public.comments where user_id = '00000000-0000-0000-0000-00000000000a'),
  0,
  'A can delete their own comment'
);

select * from finish();
rollback;
