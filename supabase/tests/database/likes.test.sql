-- Tests for the likes rules (supabase/migrations/*_likes_and_comments.sql).
-- How these tests work: see guestbook.test.sql.

begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, aud, role, email) values
  ('00000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'a@test.invalid'),
  ('00000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'b@test.invalid');

-- Act as B.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}', true);
set local role authenticated;

select lives_ok(
  $$ insert into public.likes (item_id) values ('projects/homelab') $$,
  'B can like a project'
);
select lives_ok(
  $$ insert into public.likes (item_id) values ('writing/separation-of-repo-and-state') $$,
  'B can like a post'
);

-- Act as a visitor who isn't signed in.
reset role;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
set local role anon;

select throws_ok(
  $$ select * from public.likes $$,
  '42501', null,
  'Visitors who are not signed in cannot read the likes table'
);
select is(
  (select likes from public.like_counts() where item_id = 'projects/homelab'),
  1::bigint,
  'Anyone can see how many likes an item has'
);
select throws_ok(
  $$ insert into public.likes (item_id) values ('projects/homelab') $$,
  '42501', null,
  'Visitors who are not signed in cannot like'
);

-- Act as A.
reset role;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);
set local role authenticated;

select is(
  (select count(*)::int from public.likes),
  0,
  'A cannot see who else liked things'
);
select throws_ok(
  $$ insert into public.likes (item_id, user_id)
     values ('projects/blog', '00000000-0000-0000-0000-00000000000b') $$,
  '42501', null,
  'A cannot like as B'
);
select throws_ok(
  $$ insert into public.likes (item_id) values ('projects/made-up') $$,
  '23503', null,
  'Nobody can like something that does not exist'
);
select lives_ok(
  $$ insert into public.likes (item_id) values ('projects/homelab') $$,
  'A can like a project'
);
select throws_ok(
  $$ insert into public.likes (item_id) values ('projects/homelab') $$,
  '23505', null,
  'A cannot like the same thing twice'
);

-- A tries to remove B's likes. Not an error: the rules hide B's rows, so
-- nothing is deleted. A then removes their own like.
delete from public.likes where user_id = '00000000-0000-0000-0000-00000000000b';
delete from public.likes where user_id = '00000000-0000-0000-0000-00000000000a';

reset role;
select is(
  (select count(*)::int from public.likes where user_id = '00000000-0000-0000-0000-00000000000b'),
  2,
  'A could not remove B''s likes'
);
select is(
  (select count(*)::int from public.likes where user_id = '00000000-0000-0000-0000-00000000000a'),
  0,
  'A can remove their own like'
);

select * from finish();
rollback;
