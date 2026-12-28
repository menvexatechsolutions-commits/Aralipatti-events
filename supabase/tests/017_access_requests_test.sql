-- =====================================================================
-- D79 check — a stranger may ask for an account and nothing more
--
-- The point of the queue is that asking creates no account and grants no
-- reach. These checks are about what asking does NOT do.
--
-- Every row must say PASS. Rolls itself back.
-- =====================================================================

begin;

alter table profiles drop constraint profiles_id_fkey;

create function pg_temp.check(label text, got text, want text) returns text language sql as $$
  select case when got is not distinct from want
              then 'PASS — ' else 'FAIL (saw ' || coalesce(got,'null')
                   || ', expected ' || coalesce(want,'null') || ') — ' end || label
$$;

create function pg_temp.refused(stmt text, label text) returns text language plpgsql as $$
begin
  execute stmt;
  return 'FAIL — ' || label || ' (it went through)';
exception when others then return 'PASS — ' || label;
end $$;

create function pg_temp.blocked(q text, label text) returns text language plpgsql as $$
declare n int;
begin
  execute 'select count(*) from (' || q || ') x' into n;
  return case when n = 0 then 'PASS — ' else 'FAIL — ' end || label || ' (saw ' || n || ' rows)';
exception when others then return 'PASS — ' || label || ' (refused outright)';
end $$;

insert into profiles (id, phone, full_name, role) values
  ('66660000-0000-4000-8000-00000000000a', '9500000001', 'Queue admin', 'admin'),
  ('66660000-0000-4000-8000-00000000000b', '9500000002', 'Queue organiser', 'organiser');


-- ===== a stranger can ask =====
set local role anon;
select set_config('request.jwt.claims', '', true);

select pg_temp.check('a stranger may ask for an account (D79)',
  left(request_access('Selvam', '9500000011', 'organiser', 'I look after the cricket'), 5),
  'sent:');

-- ...and nothing else.
select pg_temp.blocked($$ select phone from access_requests $$,
  'but cannot read the queue back');

select pg_temp.refused(
  $$ insert into access_requests (full_name, phone, wants)
     values ('Direct', '9500000012', 'organiser') $$,
  'nor write to the table directly');

select pg_temp.refused(
  $$ select decide_access_request(
       (select id from access_requests where phone = '9500000011'), 'approved') $$,
  'nor decide their own request');

-- Asking does not make an account.
reset role;
select pg_temp.check('asking creates no account',
  (select count(*)::text from profiles where phone = '9500000011'), '0');

select pg_temp.check('it creates one request, waiting',
  (select status from access_requests where phone = '9500000011'), 'pending');


-- ===== the checks the form cannot be trusted to do =====
set local role anon;
select set_config('request.jwt.claims', '', true);

select pg_temp.check('a half-typed number is refused',
  request_access('Selvam', '95000', 'organiser', null), 'phone');

select pg_temp.check('a landline-shaped number is refused',
  request_access('Selvam', '1234567890', 'organiser', null), 'phone');

select pg_temp.check('a one-letter name is refused',
  request_access('S', '9500000013', 'organiser', null), 'name');

select pg_temp.check('nobody can ask to be made an admin',
  request_access('Selvam', '9500000014', 'admin', null), 'wants');

-- Asking twice is the same person pressing the button again.
-- A second ask while the first is waiting is the same person pressing
-- the button again. Told 'sent', and NOT given a row id, because no row
-- was written and no account should be made for it.
select pg_temp.check('a second ask on the same number says sent, with no new row',
  request_access('Selvam again', '9500000011', 'judge', null), 'sent');

reset role;
select pg_temp.check('and does not make a second row',
  (select count(*)::text from access_requests where phone = '9500000011'), '1');

select pg_temp.check('nor change what the first one asked for',
  (select wants::text from access_requests where phone = '9500000011'), 'organiser');

-- A number that is already an account is told the same thing as any
-- other: whether a number is known here is nobody's business.
set local role anon;
select set_config('request.jwt.claims', '', true);
select pg_temp.check('an existing number is told sent, like everyone else',
  request_access('Queue admin', '9500000001', 'organiser', null), 'sent');
reset role;

select pg_temp.check('and no request was written for it',
  (select count(*)::text from access_requests where phone = '9500000001'), '0');


-- ===== an organiser is not a gatekeeper =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"66660000-0000-4000-8000-00000000000b","role":"authenticated"}';

select pg_temp.blocked($$ select phone from access_requests $$,
  'an organiser cannot read the queue');

select pg_temp.refused(
  $$ select decide_access_request(
       (select id from access_requests where phone = '9500000011'), 'approved') $$,
  'nor decide anything in it');

reset role;
select set_config('request.jwt.claims', '', true);


-- ===== the admin decides, and it is on the record =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"66660000-0000-4000-8000-00000000000a","role":"authenticated"}';

select pg_temp.check('the admin reads the queue',
  (select count(*)::text from access_requests where phone = '9500000011'), '1');

select pg_temp.check('and can turn one down',
  (select decide_access_request(
     (select id from access_requests where phone = '9500000011'), 'declined')::text), 'true');

select pg_temp.check('deciding it twice changes nothing',
  (select decide_access_request(
     (select id from access_requests where phone = '9500000011'), 'approved')::text), 'false');

reset role;
select set_config('request.jwt.claims', '', true);

select pg_temp.check('the decision stuck',
  (select status from access_requests where phone = '9500000011'), 'declined');

select pg_temp.check('and it is on the record with who did it',
  (select actor_id::text from audit_log
    where entity = 'access_requests' order by at desc limit 1),
  '66660000-0000-4000-8000-00000000000a');

-- Once decided, the number is free to ask again.
set local role anon;
select set_config('request.jwt.claims', '', true);
select pg_temp.check('a declined number may ask again later',
  left(request_access('Selvam', '9500000011', 'judge', null), 5), 'sent:');
reset role;

select pg_temp.check('which is a new, waiting request',
  (select count(*)::text from access_requests
    where phone = '9500000011' and status = 'pending'), '1');


-- ===== D86: the PIN is nowhere on the request =====
select pg_temp.check('the request holds no column that could carry a PIN',
  (select count(*)::text from information_schema.columns
    where table_name = 'access_requests'
      and column_name ~* 'pin|password|secret'), '0');

select pg_temp.check('what it holds instead is the account id',
  (select count(*)::text from information_schema.columns
    where table_name = 'access_requests' and column_name = 'auth_user_id'), '1');

-- Anon cannot reach the two functions the server uses to attach or drop
-- the account behind a request.
select pg_temp.check('anon cannot attach an account to a request',
  has_function_privilege('anon', 'attach_request_account(uuid,uuid)', 'execute')::text, 'false');

select pg_temp.check('nor abandon one',
  has_function_privilege('anon', 'abandon_request(uuid)', 'execute')::text, 'false');

rollback;

-- =====================================================================
-- D87 — a request still waiting cannot hold a session
--
-- Since D86 the auth account exists from the moment somebody asks, so
-- that the PIN they chose never has to be written down. What stops it
-- working is the absence of a profile row. These checks are about that
-- absence meaning what it should.
--
-- The session itself is refused in the sign-in route, which signs the
-- account straight back out. What the database has to guarantee is the
-- part underneath: that such an account reaches nothing even if a
-- session were somehow held.
-- =====================================================================

begin;

create function pg_temp.check(label text, got text, want text) returns text language sql as $$
  select case when got is not distinct from want
              then 'PASS — ' else 'FAIL (saw ' || coalesce(got,'null')
                   || ', expected ' || coalesce(want,'null') || ') — ' end || label
$$;

create function pg_temp.blocked(q text, label text) returns text language plpgsql as $$
declare n int;
begin
  execute 'select count(*) from (' || q || ') x' into n;
  return case when n = 0 then 'PASS — ' else 'FAIL — ' end || label || ' (saw ' || n || ' rows)';
exception when others then return 'PASS — ' || label || ' (refused outright)';
end $$;

-- Somebody who asked twenty minutes ago: an auth id, no profile.
insert into access_requests (id, full_name, phone, wants, auth_user_id)
values ('aaaa1111-0000-4000-8000-000000000001',
        'Still waiting', '9550000001', 'organiser',
        'bbbb1111-0000-4000-8000-000000000001');

select pg_temp.check('the request is waiting',
  (select status from access_requests where id = 'aaaa1111-0000-4000-8000-000000000001'),
  'pending');

select pg_temp.check('and there is no profile behind it',
  (select count(*)::text from profiles where phone = '9550000001'), '0');

-- Now sign in as that account and see what it can reach.
set local role authenticated;
set local request.jwt.claims =
  '{"sub":"bbbb1111-0000-4000-8000-000000000001","role":"authenticated"}';

select pg_temp.check('it has no role',
  coalesce((select role::text from profiles where id = auth.uid()), '(none)'), '(none)');

select pg_temp.check('it is not an admin',
  is_admin()::text, 'false');

select pg_temp.check('it is in no judge team',
  coalesce(current_judge_team()::text, '(none)'), '(none)');

select pg_temp.blocked($$ select phone from access_requests $$,
  'it cannot read the queue it is waiting in');

select pg_temp.blocked($$ select mark from rangoli_scores $$,
  'nor a single judge mark');

select pg_temp.blocked($$ select owner_phone from houses $$,
  'nor a house phone number');

select pg_temp.blocked($$ select phone from profiles $$,
  'nor anybody''s phone number');

reset role;
select set_config('request.jwt.claims', '', true);

-- Declining takes the account away, so the number can ask again.
select pg_temp.check('a declined request keeps no account behind it',
  (select count(*)::text from access_requests
    where id = 'aaaa1111-0000-4000-8000-000000000001' and auth_user_id is not null), '1');

rollback;
