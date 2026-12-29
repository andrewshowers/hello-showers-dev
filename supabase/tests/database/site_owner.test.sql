begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, aud, role, email) values
  ('00000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated', 'a@test.invalid'),
  ('00000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated', 'b@test.invalid');
insert into public.guestbook (user_id, name, message) values
  ('00000000-0000-0000-0000-00000000000a', 'Same', 'A'),
  ('00000000-0000-0000-0000-00000000000b', 'Same', 'B');
insert into public.comments (user_id, item_id, name, message)
  select user_id, 'writing/separation-of-repo-and-state', name, message from public.guestbook;

select is((select count(*)::int from public.comment_messages where is_owner), 0, 'No badges by default');
select is((select count(*)::int from public.guestbook_messages where is_owner), 0, 'No guestbook badge by default');
insert into site_identity.site_owner (user_id) values ('00000000-0000-0000-0000-00000000000a');
select throws_ok($$ insert into site_identity.site_owner (user_id) values ('00000000-0000-0000-0000-00000000000b') $$,
  '23505', null, 'Only one owner');

set local role anon;
select throws_ok($$ select user_id from public.comments $$, '42501', null, 'anon cannot read raw comment UUIDs');
select throws_ok($$ select user_id from public.guestbook $$, '42501', null, 'anon cannot read raw guestbook UUIDs');
select throws_ok($$ select id from public.guestbook where user_id = auth.uid() $$,
  '42501', null, 'anon cannot filter on private IDs');
select throws_ok($$ select * from site_identity.site_owner $$, '42501', null, 'No anonymous lookup');
select throws_ok($$ delete from site_identity.site_owner $$, '42501', null, 'No anonymous removal');
select throws_ok($$ select user_id from public.comment_messages $$, '42703', null, 'No comment UUID');
select throws_ok($$ select user_id from public.guestbook_messages $$, '42703', null, 'No guestbook UUID');
select is((select string_agg(message, '') from public.comment_messages where is_owner), 'A', 'Only A has a comment badge');
select is((select string_agg(message, '') from public.guestbook_messages where is_owner), 'A', 'Only A has a guestbook badge');
select is((select count(*)::int from public.comment_messages where is_mine), 0, 'No signed-out edit controls');

reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select user_id from public.comments $$, '42501', null, 'authenticated cannot read raw comment UUIDs');
select throws_ok($$ select user_id from public.guestbook $$, '42501', null, 'authenticated cannot read raw guestbook UUIDs');
select throws_ok($$ select id from public.guestbook where user_id = auth.uid() $$,
  '42501', null, 'authenticated cannot filter on private IDs');
select throws_ok($$ select * from site_identity.site_owner $$, '42501', null, 'No signed-in lookup');
select throws_ok($$ insert into site_identity.site_owner (user_id) values (auth.uid()) $$, '42501', null, 'No claiming ownership');
select throws_ok($$ update site_identity.site_owner set user_id = auth.uid() $$, '42501', null, 'No replacing owner');
select throws_ok($$ delete from public.comment_messages $$, '42501', null, 'No deletes through the view');
select throws_ok($$ update public.guestbook_messages set message = 'edited' $$, '42501', null, 'No updates through the view');
select is((select string_agg(message, '') from public.comment_messages where is_mine and not is_owner), 'B', 'Only B can edit as B');
select is((select string_agg(message, '') from public.guestbook_messages where is_mine and not is_owner), 'B', 'B sees their own entry');
reset role;
delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';
select is((select count(*)::int from site_identity.site_owner), 0, 'Deleting the account clears ownership');
select * from finish();
rollback;
