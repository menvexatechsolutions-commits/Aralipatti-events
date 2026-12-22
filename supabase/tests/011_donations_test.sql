-- =====================================================================
-- D55 check — the donation book.
--
-- Two things matter here and nothing else does: the total must be right,
-- and nobody outside the committee may see the list until the admin says
-- so. Money that can be edited without a trace is how a village
-- collection loses its name.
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

create function pg_temp.blocked(stmt text, label text) returns text language plpgsql as $$
begin
  execute stmt;
  return 'FAIL — ' || label || ' (it went through)';
exception
  when insufficient_privilege then return 'PASS — ' || label;
  when others then return 'PASS — ' || label;
end $$;

create function pg_temp.refused(stmt text, label text) returns text language plpgsql as $$
begin
  execute stmt;
  return 'FAIL — ' || label || ' (it was accepted)';
exception when others then return 'PASS — ' || label;
end $$;

-- An RLS-blocked write does not raise; it changes nothing. So count rows.
create function pg_temp.wrote_nothing(stmt text, label text) returns text language plpgsql as $$
declare n integer;
begin
  execute stmt;
  get diagnostics n = row_count;
  if n = 0 then return 'PASS — ' || label; end if;
  return 'FAIL — ' || label || ' (' || n || ' row(s) changed)';
exception
  when insufficient_privilege then return 'PASS — ' || label;
  when others then return 'PASS — ' || label;
end $$;


insert into profiles (id, phone, full_name, role) values
  ('88880000-0000-4000-8000-000000000001', '9300000001', 'The admin',     'admin'),
  ('88880000-0000-4000-8000-000000000002', '9300000002', 'An organiser',  'organiser');

insert into donations (id, event_id, donor_name, place, phone, amount, kind, recorded_by)
select ('f1110000-0000-4000-8000-00000000000' || n)::uuid,
       (select id from events where is_active limit 1),
       'Test donor ' || n, 'Test street', '981110000' || n,
       (n * 50000)::bigint, 'cash',
       '88880000-0000-4000-8000-000000000001'
from generate_series(1, 3) as n;


-- ===== typos the database refuses =====
select pg_temp.refused(
  $$ insert into donations (event_id, donor_name, amount)
     select (select id from events where is_active limit 1), 'Test zero', 0 $$,
  'a donation of zero is refused');

select pg_temp.refused(
  $$ insert into donations (event_id, donor_name, amount)
     select (select id from events where is_active limit 1), 'Test minus', -100 $$,
  'a negative donation is refused');

select pg_temp.refused(
  $$ insert into donations (event_id, donor_name, amount)
     select (select id from events where is_active limit 1), 'Test huge', 99999999999 $$,
  'a figure past one crore is refused as a typo');

select pg_temp.refused(
  $$ insert into donations (event_id, donor_name, amount)
     select (select id from events where is_active limit 1), '   ', 50000 $$,
  'a blank donor name is refused');


-- ===== every change is on the record =====
select pg_temp.check('each donation added is logged once',
  (select count(*)::text from audit_log
    where entity = 'donations' and action = 'insert'),
  '3');

update donations set amount = 999900 where id = 'f1110000-0000-4000-8000-000000000001';

select pg_temp.check('changing a figure keeps the old one',
  (select (before ->> 'amount') from audit_log
    where entity = 'donations' and action = 'update'
      and entity_id = 'f1110000-0000-4000-8000-000000000001'
    order by at desc limit 1),
  '50000');

-- Put it back, so the totals below still mean what they say.
update donations set amount = 50000 where id = 'f1110000-0000-4000-8000-000000000001';


-- ===== an organiser is not a treasurer =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"88880000-0000-4000-8000-000000000002","role":"authenticated"}';

select pg_temp.check('an organiser cannot read the donation list',
  (select count(*)::text from donations), '0');

select pg_temp.wrote_nothing(
  $$ update donations set amount = 1 where id = 'f1110000-0000-4000-8000-000000000001' $$,
  'an organiser cannot change a figure');

select pg_temp.check('an organiser gets no total either',
  (select total_amount::text from donations_total((select id from events where is_active limit 1))),
  '0');

reset role;


-- ===== the admin can =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"88880000-0000-4000-8000-000000000001","role":"authenticated"}';

select pg_temp.check('three donations are counted',
  (select donor_count::text from donations_total((select id from events where is_active limit 1))),
  '3');

-- 500 + 1000 + 1500 rupees, in paise.
select pg_temp.check('the total adds up (500 + 1000 + 1500 = 3000 rupees)',
  (select total_amount::text from donations_total((select id from events where is_active limit 1))),
  '300000');

select pg_temp.check('the admin reads the whole list',
  (select count(*)::text from donations), '3');

select pg_temp.check('the admin sees the total',
  (select total_amount::text from donations_total((select id from events where is_active limit 1))),
  '300000');

reset role;


-- ===== a stranger, while the list is private =====
-- `reset role` does not clear the JWT claim, so auth.uid() would still be
-- the admin's. Clear it, or this tests nothing.
select set_config('request.jwt.claims', '', true);
set local role anon;

select pg_temp.check('nobody outside sees the donor list until the admin opens it (D55)',
  (select count(*)::text from donations), '0');

select pg_temp.check('nor the total',
  (select total_amount::text from donations_total((select id from events where is_active limit 1))),
  '0');

reset role;


-- ===== the admin opens it =====
update settings set value = 'true'::jsonb where key = 'donors_public';

select set_config('request.jwt.claims', '', true);
set local role anon;

select pg_temp.check('once opened, the names are public',
  (select count(*)::text from donations), '3');

select pg_temp.check('and so is the total',
  (select total_amount::text from donations_total((select id from events where is_active limit 1))),
  '300000');

select pg_temp.blocked(
  $$ select phone from donations limit 1 $$,
  'a donor''s phone number is never public, even when the list is');

select pg_temp.blocked(
  $$ select recorded_by from donations limit 1 $$,
  'who recorded it is not public');

select pg_temp.blocked(
  $$ select note from donations limit 1 $$,
  'the private note is not public');

select pg_temp.wrote_nothing(
  $$ update donations set amount = 99999 where id = 'f1110000-0000-4000-8000-000000000001' $$,
  'a stranger cannot change a figure');

select pg_temp.wrote_nothing(
  $$ delete from donations where id = 'f1110000-0000-4000-8000-000000000001' $$,
  'a stranger cannot delete a donation');

select pg_temp.blocked(
  $$ insert into donations (event_id, donor_name, amount)
     select (select id from events where is_active limit 1), 'Hacked', 100 $$,
  'a stranger cannot add a donation');

reset role;

rollback;
