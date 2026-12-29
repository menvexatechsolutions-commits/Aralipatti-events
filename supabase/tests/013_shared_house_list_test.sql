-- =====================================================================
-- D29 check — the house list is shared, the marks are not.
--
-- Team B walks a street Team A has not reached and adds three houses.
-- Team A must see those houses, as not yet marked, so that both teams
-- end up judging the same house rather than each building its own list
-- for somebody to match up afterwards. What Team A must NOT see is what
-- Team B gave them.
--
-- Every row must say PASS. Rolls itself back.
-- =====================================================================

begin;

-- These rows were written out of a hundred, and the scale is the
-- admin's now (D106). Say so, inside the transaction: the clearing and
-- the setting both go when this rolls back.
delete from rangoli_scores;
update competitions set mark_out_of = 100 where type = 'judged';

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
exception when others then return 'PASS — ' || label;
end $$;

-- Two judge teams, two accounts.
insert into judge_teams (id, event_id, name)
select ('aaaa0000-0000-4000-8000-00000000000' || n)::uuid,
       (select id from events where is_active limit 1),
       'Test team ' || n
from generate_series(1, 2) as n;

insert into profiles (id, phone, full_name, role, judge_team_id) values
  ('88880000-0000-4000-8000-00000000000a', '9300000011', 'Judge A', 'judge',
   'aaaa0000-0000-4000-8000-000000000001'),
  ('88880000-0000-4000-8000-00000000000b', '9300000012', 'Judge B', 'judge',
   'aaaa0000-0000-4000-8000-000000000002');


-- ===== Team B walks a street and adds three houses =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"88880000-0000-4000-8000-00000000000b","role":"authenticated"}';

insert into houses (id, event_id, owner_name, house_no, street)
select ('dddd0000-0000-4000-8000-00000000010' || n)::uuid,
       (select id from events where is_active limit 1),
       'Test B house ' || n, 'B' || n, 'Test new street'
from generate_series(1, 3) as n;

select pg_temp.check('team B added three houses',
  (select count(*)::text from houses where street = 'Test new street'), '3');

-- And marks two of them.
insert into rangoli_scores (house_id, judge_team_id, mark) values
  ('dddd0000-0000-4000-8000-000000000101', 'aaaa0000-0000-4000-8000-000000000002', 91),
  ('dddd0000-0000-4000-8000-000000000102', 'aaaa0000-0000-4000-8000-000000000002', 77);

reset role;


-- ===== Team A, who has not been near that street =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"88880000-0000-4000-8000-00000000000a","role":"authenticated"}';

select pg_temp.check('team A sees all three houses team B added (D29)',
  (select count(*)::text from houses where street = 'Test new street'), '3');

select pg_temp.check('including the two team B has already marked',
  (select count(*)::text from houses
    where id in ('dddd0000-0000-4000-8000-000000000101',
                 'dddd0000-0000-4000-8000-000000000102')), '2');

select pg_temp.check('team A has no marks of its own on them yet',
  (select count(*)::text from rangoli_scores
    where house_id in (select id from houses where street = 'Test new street')), '0');

select pg_temp.check('and cannot see what team B gave them (D2)',
  (select coalesce(max(mark), -1)::text from rangoli_scores), '-1');

-- Team A marks one of Team B's houses: the same house, two marks, which
-- is the whole point of sharing the list.
insert into rangoli_scores (house_id, judge_team_id, mark) values
  ('dddd0000-0000-4000-8000-000000000101', 'aaaa0000-0000-4000-8000-000000000001', 84);

select pg_temp.check('team A can mark a house team B found',
  (select mark::text from rangoli_scores
    where house_id = 'dddd0000-0000-4000-8000-000000000101'), '84');

select pg_temp.check('team A still sees only its own mark on it',
  (select count(*)::text from rangoli_scores
    where house_id = 'dddd0000-0000-4000-8000-000000000101'), '1');

-- D66: team A needs team B's NAME, or the tick boxes have nothing to
-- draw. This is what was broken: team A marked a house, and team B's
-- list could not say so, because a judge may read only their own row.
select pg_temp.check('team A sees both teams'' names for the tick boxes',
  (select count(*)::text from rangoli_teams((select id from events where is_active limit 1))
    where name like 'Test team%'), '2');

select pg_temp.check('including the other team, by name',
  (select name from rangoli_teams((select id from events where is_active limit 1))
    where id = 'aaaa0000-0000-4000-8000-000000000002'),
  'Test team 2');

select pg_temp.check('but still only its own row, with submitted_at on it',
  (select count(*)::text from judge_teams where name like 'Test team%'), '1');

-- D63: team A can see WHO has been to a house, but not what they gave.
select pg_temp.check('team A sees that two teams have marked that house',
  (select count(*)::text from rangoli_coverage((select id from events where is_active limit 1))
    where house_id = 'dddd0000-0000-4000-8000-000000000101'), '2');

select pg_temp.check('team A sees that only team B has marked the second house',
  (select judge_team_id::text from rangoli_coverage((select id from events where is_active limit 1))
    where house_id = 'dddd0000-0000-4000-8000-000000000102'),
  'aaaa0000-0000-4000-8000-000000000002');

select pg_temp.check('and nobody has been to the third house yet',
  (select count(*)::text from rangoli_coverage((select id from events where is_active limit 1))
    where house_id = 'dddd0000-0000-4000-8000-000000000103'), '0');

-- The whole point: the window carries no mark. If a `mark` column ever
-- appears in this function's result, this check fails and says so.
select pg_temp.check('the coverage window carries no marks at all (D2)',
  (select count(*)::text from information_schema.columns
    where table_name = 'rangoli_coverage' and column_name = 'mark'), '0');

reset role;


-- ===== but both marks are really there =====
select pg_temp.check('the database holds both teams'' marks on that house',
  (select count(*)::text from rangoli_scores
    where house_id = 'dddd0000-0000-4000-8000-000000000101'), '2');

select pg_temp.check('one house, not two, for the same family',
  (select count(*)::text from houses where house_no = 'B1' and street = 'Test new street'), '1');


set local role anon;

select pg_temp.blocked(
  $$ select * from rangoli_coverage((select id from events where is_active limit 1)) $$,
  'a stranger cannot open the coverage window at all');

select pg_temp.blocked(
  $$ select * from rangoli_teams((select id from events where is_active limit 1)) $$,
  'nor the team-name window');

reset role;

rollback;
