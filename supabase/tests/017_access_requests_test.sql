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
  request_access('Selvam', '9500000011', 'organiser', 'I look after the cricket'), 'sent');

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
select pg_temp.check('a second ask on the same number says sent',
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
  request_access('Selvam', '9500000011', 'judge', null), 'sent');
reset role;

select pg_temp.check('which is a new, waiting request',
  (select count(*)::text from access_requests
    where phone = '9500000011' and status = 'pending'), '1');

rollback;
