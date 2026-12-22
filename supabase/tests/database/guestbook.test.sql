-- Tests for the guestbook's rules (supabase/migrations), written with pgTAP,
-- a testing library for Postgres. Each line like `select ok(...)` is one test
-- that passes or fails on its own.
--
-- Run them with `pnpm run test:db` (needs Docker). That starts a throwaway
-- Postgres on your machine, builds it from the migrations, and runs every file
-- in supabase/tests. GitHub Actions does the same before each deploy. They
-- never touch the real database.
--
-- Everything happens inside one transaction that ends in `rollback`, so the
-- pretend users and entries vanish afterwards.
--
-- How a test pretends to be a visitor: `set local role` switches to Supabase's
-- `anon` (not signed in) or `authenticated` (signed in) role, and
-- `request.jwt.claims` is what auth.uid() reads to know who is signed in.

begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

-- Two pretend users, A and B, with fixed ids so the tests can name them.
insert into auth.users (id, aud, role, email) values
  ('00000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'a@test.invalid'),
  ('00000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'b@test.invalid');

-- Act as B (signed in).
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}', true);
set local role authenticated;

select lives_ok(
  $$ insert into public.guestbook (name, message) values ('B', 'hello from B') $$,
  'B can add an entry'
);

-- Act as a visitor who isn't signed in.
reset role;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
set local role anon;

select is((select count(*)::int from public.guestbook), 1, 'Anyone can read entries');
select throws_ok(
  $$ insert into public.guestbook (name, message) values ('X', 'anon post') $$,
  '42501', null,
  'Visitors who are not signed in cannot write'
);

-- Act as A (signed in).
reset role;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$ insert into public.guestbook (user_id, name, message)
     values ('00000000-0000-0000-0000-00000000000b', 'A as B', 'spoof') $$,
  '42501', null,
  'A cannot post as B'
);
select lives_ok(
  $$ insert into public.guestbook (name, message) values ('A', 'hello from A') $$,
  'A can add an entry'
);
select is(
  (select user_id from public.guestbook where name = 'A'),
  '00000000-0000-0000-0000-00000000000a'::uuid,
  'The database fills in who wrote it'
);
select throws_ok(
  $$ insert into public.guestbook (name, message) values ('A', 'second') $$,
  '23505', null,
  'A cannot add a second entry'
);

-- Changing someone else's entry isn't an error: the rules hide B's row from
-- A's update and delete, so they change nothing. Check that afterwards.
update public.guestbook set message = 'hacked'
  where user_id = '00000000-0000-0000-0000-00000000000b';
delete from public.guestbook
  where user_id = '00000000-0000-0000-0000-00000000000b';

select throws_ok(
  $$ update public.guestbook set created_at = '2000-01-01'
     where user_id = '00000000-0000-0000-0000-00000000000a' $$,
  '42501', null,
  'A cannot backdate their entry'
);
select throws_ok(
  $$ update public.guestbook set user_id = '00000000-0000-0000-0000-00000000000b'
     where user_id = '00000000-0000-0000-0000-00000000000a' $$,
  '42501', null,
  'A cannot hand their entry to B'
);
select throws_ok(
  $$ update public.guestbook set message = '   '
     where user_id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', null,
  'A blank message is refused'
);
select throws_ok(
  $$ update public.guestbook set message = repeat('x', 281)
     where user_id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', null,
  'A message over 280 characters is refused'
);
select throws_ok(
  $$ select public.guestbook_touch() $$,
  '42501', null,
  'Visitors cannot call the trigger function'
);
select lives_ok(
  $$ update public.guestbook set message = 'edited by A'
     where user_id = '00000000-0000-0000-0000-00000000000a' $$,
  'A can edit their own entry'
);

-- Back to the database's own role, to check the results without the rules
-- getting in the way.
reset role;

select is(
  (select message from public.guestbook where user_id = '00000000-0000-0000-0000-00000000000b'),
  'hello from B',
  'A could not edit or delete B''s entry'
);
select isnt(
  (select updated_at from public.guestbook where user_id = '00000000-0000-0000-0000-00000000000a'),
  null,
  'Editing an entry sets updated_at'
);

-- Act as A again, to delete their own entry.
set local role authenticated;
delete from public.guestbook where user_id = '00000000-0000-0000-0000-00000000000a';
reset role;
select is(
  (select count(*)::int from public.guestbook where user_id = '00000000-0000-0000-0000-00000000000a'),
  0,
  'A can delete their own entry'
);

select * from finish();
rollback;
