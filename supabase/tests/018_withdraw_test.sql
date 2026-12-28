-- =====================================================================
-- D80 check — a published result can be taken back
--
-- The point is that withdrawing removes it from the public page without
-- deleting anything and without losing who saw what.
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

create temp table ev as select id from events where is_active limit 1;
grant select on ev to public;

insert into profiles (id, phone, full_name, role) values
  ('55550000-0000-4000-8000-00000000000a', '9600000001', 'Withdraw admin', 'admin'),
  ('55550000-0000-4000-8000-00000000000b', '9600000002', 'Withdraw organiser', 'organiser');

-- A race with three published winners.
create temp table c as
  select id from competitions
   where event_id = (select id from ev) and type = 'race' limit 1;
grant select on c to public;

alter table results disable trigger results_protect_published;
delete from results where competition_id = (select id from c);
alter table results enable trigger results_protect_published;

insert into results (competition_id, position, free_text_name, status,
                     recorded_by, approved_by, approved_at)
select (select id from c), n, 'Runner ' || n, 'published',
       '55550000-0000-4000-8000-00000000000a',
       '55550000-0000-4000-8000-00000000000a', now()
  from generate_series(1, 3) n;

select pg_temp.check('three winners are public to begin with',
  (select count(*)::text from results
    where competition_id = (select id from c) and status = 'published'), '3');


-- ===== an organiser cannot take one back =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"55550000-0000-4000-8000-00000000000b","role":"authenticated"}';

select pg_temp.refused(
  $$ select withdraw_result(
       (select id from results where competition_id = (select id from c) and position = 1),
       'I disagree') $$,
  'an organiser cannot withdraw a published result (D80)');

reset role;
select set_config('request.jwt.claims', '', true);


-- ===== the admin can, but not without saying why =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"55550000-0000-4000-8000-00000000000a","role":"authenticated"}';

select pg_temp.refused(
  $$ select withdraw_result(
       (select id from results where competition_id = (select id from c) and position = 1),
       '  ') $$,
  'not even an admin, without a reason (D5)');

select pg_temp.check('the admin withdraws the first place',
  (select withdraw_result(
     (select id from results where competition_id = (select id from c) and position = 1),
     'wrong boy announced')::text), 'true');

select pg_temp.check('withdrawing it twice says there was nothing to take back',
  (select withdraw_result(
     (select id from results where competition_id = (select id from c) and position = 1),
     'again')::text), 'false');

reset role;
select set_config('request.jwt.claims', '', true);


-- ===== what it did, and did not do =====
select pg_temp.check('the row is still there',
  (select count(*)::text from results
    where competition_id = (select id from c) and position = 1), '1');

select pg_temp.check('it is back in the approval queue',
  (select status::text from results
    where competition_id = (select id from c) and position = 1), 'pending_approval');

select pg_temp.check('with the approval cleared',
  (select (approved_by is null and approved_at is null)::text from results
    where competition_id = (select id from c) and position = 1), 'true');

select pg_temp.check('and the reason on it',
  (select correction_reason from results
    where competition_id = (select id from c) and position = 1), 'wrong boy announced');

select pg_temp.check('the other two are untouched',
  (select count(*)::text from results
    where competition_id = (select id from c) and status = 'published'), '2');

select pg_temp.check('the change is on the record',
  (select count(*)::text from audit_log
    where entity = 'results' and action = 'update'
      and entity_id = (select id from results
                        where competition_id = (select id from c) and position = 1)), '1');


-- ===== the public no longer sees it =====
set local role anon;
select set_config('request.jwt.claims', '', true);

select pg_temp.check('the withdrawn place is gone from the public page',
  (select count(*)::text from results
    where competition_id = (select id from c) and position = 1), '0');

select pg_temp.check('the ones still standing are still there',
  (select count(*)::text from results where competition_id = (select id from c)), '2');

reset role;


-- ===== the whole competition, in one press =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"55550000-0000-4000-8000-00000000000a","role":"authenticated"}';

select pg_temp.check('the rest come back together',
  (select withdraw_competition((select id from c), 'marks were wrong')::text), '2');

select pg_temp.check('and a second press finds nothing left to take',
  (select withdraw_competition((select id from c), 'again')::text), '0');

reset role;
select set_config('request.jwt.claims', '', true);

select pg_temp.check('nothing of this competition is public now',
  (select count(*)::text from results
    where competition_id = (select id from c) and status = 'published'), '0');

select pg_temp.check('but all three rows survive',
  (select count(*)::text from results where competition_id = (select id from c)), '3');


-- ===== and it can go out again the ordinary way =====
update results
   set status = 'published',
       approved_by = '55550000-0000-4000-8000-00000000000a',
       approved_at = now(),
       correction_reason = 'republished after the marks were fixed'
 where competition_id = (select id from c);

select pg_temp.check('republishing works, and is the ordinary approve',
  (select count(*)::text from results
    where competition_id = (select id from c) and status = 'published'), '3');

rollback;
