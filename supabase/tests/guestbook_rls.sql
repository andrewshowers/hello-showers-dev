-- Checks the guestbook's rules (supabase/migrations) by acting as different
-- visitors. Paste it into the Supabase SQL Editor and run it.
--
-- It creates two pretend users, A and B, tries what each may and may not do,
-- then ends with an error on purpose: the error undoes everything, so the
-- database is left exactly as it was. Read the results in the error message.
--
-- How it pretends to be a visitor: `set local role` switches to Supabase's
-- `anon` (not signed in) or `authenticated` (signed in) role, and
-- `request.jwt.claims` is what auth.uid() reads to know who is signed in.
do $test$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  out text := '';
  n int;
  b_entry bigint;
begin
  insert into auth.users (id, aud, role, email) values
    (a, 'authenticated', 'authenticated', 'a@test.invalid'),
    (b, 'authenticated', 'authenticated', 'b@test.invalid');

  -- B signs in and writes an entry.
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.guestbook (name, message) values ('B', 'hello from B') returning id into b_entry;
  out := out || '1 B adds own entry: ok' || chr(10);
  reset role;

  -- A visitor who isn't signed in.
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  set local role anon;
  select count(*) into n from public.guestbook;
  out := out || '2 anon reads: ' || n || ' row(s)' || chr(10);
  begin
    insert into public.guestbook (name, message) values ('X', 'anon post');
    out := out || '3 anon insert: ALLOWED (BAD)' || chr(10);
  exception when others then out := out || '3 anon insert: refused (' || sqlerrm || ')' || chr(10); end;
  reset role;

  -- A signs in.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    insert into public.guestbook (user_id, name, message) values (b, 'A as B', 'spoof');
    out := out || '4 A posts as B: ALLOWED (BAD)' || chr(10);
  exception when others then out := out || '4 A posts as B: refused (' || sqlerrm || ')' || chr(10); end;
  insert into public.guestbook (name, message) values ('A', 'hello from A');
  select count(*) into n from public.guestbook where user_id = a;
  out := out || '5 A adds own entry, owner filled in: ' || n || chr(10);
  begin
    insert into public.guestbook (name, message) values ('A', 'second');
    out := out || '6 A second entry: ALLOWED (BAD)' || chr(10);
  exception when others then out := out || '6 A second entry: refused (' || sqlerrm || ')' || chr(10); end;
  update public.guestbook set message = 'hacked' where id = b_entry;
  get diagnostics n = row_count;
  out := out || '7 A edits B''s entry: ' || n || ' row(s) changed' || chr(10);
  delete from public.guestbook where id = b_entry;
  get diagnostics n = row_count;
  out := out || '8 A deletes B''s entry: ' || n || ' row(s) deleted' || chr(10);
  begin
    update public.guestbook set created_at = '2000-01-01' where user_id = a;
    out := out || '9 A backdates own entry: ALLOWED (BAD)' || chr(10);
  exception when others then out := out || '9 A backdates own entry: refused (' || sqlerrm || ')' || chr(10); end;
  begin
    update public.guestbook set user_id = b where user_id = a;
    out := out || '10 A hands entry to B: ALLOWED (BAD)' || chr(10);
  exception when others then out := out || '10 A hands entry to B: refused (' || sqlerrm || ')' || chr(10); end;
  update public.guestbook set message = 'edited by A' where user_id = a;
  select count(*) into n from public.guestbook where user_id = a and updated_at is not null;
  out := out || '11 A edits own entry, updated_at set: ' || n || chr(10);
  begin
    update public.guestbook set message = '   ' where user_id = a;
    out := out || '12 blank message: ALLOWED (BAD)' || chr(10);
  exception when others then out := out || '12 blank message: refused (' || sqlerrm || ')' || chr(10); end;
  begin
    update public.guestbook set message = repeat('x', 281) where user_id = a;
    out := out || '13 281 chars: ALLOWED (BAD)' || chr(10);
  exception when others then out := out || '13 281 chars: refused (' || sqlerrm || ')' || chr(10); end;
  begin
    perform public.guestbook_touch();
    out := out || '14 call trigger fn: ALLOWED (BAD)' || chr(10);
  exception when others then out := out || '14 call trigger fn: refused (' || sqlerrm || ')' || chr(10); end;
  delete from public.guestbook where user_id = a;
  get diagnostics n = row_count;
  out := out || '15 A deletes own entry: ' || n || ' row(s) deleted' || chr(10);
  reset role;

  -- Expected: 1 ok, 2 one row, 3/4/6/9/10/12/13/14 refused, 5 1, 7 0, 8 0,
  -- 11 1, 15 1.
  raise exception E'TEST RESULTS (rolled back):\n%', out;
end
$test$;
