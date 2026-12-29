-- =====================================================================
-- D73-D77 checks — the gaps the rangoli walk-through turned up
--
--   D73  a finished team cannot add another house
--   D74  the admin can reopen a team, and it is on the record
--   D75  publishing writes every house, not the top few
--   D76  the public cannot see what any team gave
--   D77  a published place carries the average it went out with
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
-- A judge must belong to a team. The live judges are parked below so the
-- board can be cleared; this lets them be parked. Rolled back with
-- everything else.
alter table profiles drop constraint profiles_judge_team_shape;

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

create function pg_temp.allowed(stmt text, label text) returns text language plpgsql as $$
begin
  execute stmt;
  return 'PASS — ' || label;
exception when others then return 'FAIL — ' || label || ' (' || sqlerrm || ')';
end $$;

create function pg_temp.blocked(q text, label text) returns text language plpgsql as $$
declare n int;
begin
  execute 'select count(*) from (' || q || ') x' into n;
  return case when n = 0 then 'PASS — ' else 'FAIL — ' end || label || ' (saw ' || n || ' rows)';
exception when others then return 'PASS — ' || label || ' (refused outright)';
end $$;


-- A clean board: this event's own judging, cleared inside the
-- transaction so the live data is irrelevant to the outcome.
create temp table ev as select id from events where is_active limit 1;
-- The test switches roles; the scratch table has to follow it.
grant select on ev to public;

alter table results disable trigger results_protect_published;
delete from results where competition_id in
  (select id from competitions where event_id = (select id from ev) and type = 'judged');
alter table results enable trigger results_protect_published;
-- Marks are locked once a team has submitted, and that lock applies to
-- deletes too. Open the teams first, inside this transaction.
update judge_teams set submitted_at = null where event_id = (select id from ev);
delete from rangoli_scores where house_id in
  (select id from houses where event_id = (select id from ev));
delete from houses where event_id = (select id from ev);
-- A real judge account points at a real team, and the guard refuses to
-- orphan it. Park the live judges first; the rollback puts them back.
update profiles set judge_team_id = null where judge_team_id is not null;
delete from judge_teams where event_id = (select id from ev);

update competitions set max_prize_places = 3, big_prize_places = 3
 where event_id = (select id from ev) and type = 'judged';

insert into profiles (id, phone, full_name, role) values
  ('77770000-0000-4000-8000-00000000000a', '9400000001', 'Gap admin', 'admin');

insert into judge_teams (id, event_id, name) values
  ('77770000-0000-4000-8000-0000000000aa', (select id from ev), 'Gap team A'),
  ('77770000-0000-4000-8000-0000000000bb', (select id from ev), 'Gap team B');

insert into profiles (id, phone, full_name, role, judge_team_id) values
  ('77770000-0000-4000-8000-00000000000b', '9400000002', 'Gap judge A', 'judge',
   '77770000-0000-4000-8000-0000000000aa');

insert into houses (id, event_id, owner_name, status)
select ('77770000-0000-4000-8000-00000000' || lpad(n::text, 4, '0'))::uuid,
       (select id from ev), 'Gap house ' || n, 'entered'
  from generate_series(1, 5) n;

insert into rangoli_scores (house_id, judge_team_id, mark)
select ('77770000-0000-4000-8000-00000000' || lpad(n::text, 4, '0'))::uuid,
       '77770000-0000-4000-8000-0000000000aa', 100 - n * 5
  from generate_series(1, 5) n;
insert into rangoli_scores (house_id, judge_team_id, mark)
select ('77770000-0000-4000-8000-00000000' || lpad(n::text, 4, '0'))::uuid,
       '77770000-0000-4000-8000-0000000000bb', 98 - n * 5
  from generate_series(1, 5) n;


-- ===== D73: while the team is still out, it may add a house =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"77770000-0000-4000-8000-00000000000b","role":"authenticated"}';

select pg_temp.allowed(
  $$ insert into houses (event_id, owner_name, status)
     values ((select id from ev), 'Added while judging', 'entered') $$,
  'a team still out may add a house');

reset role;
select set_config('request.jwt.claims', '', true);


-- ===== D73: once it has finished, it may not =====
update judge_teams set submitted_at = now()
 where id = '77770000-0000-4000-8000-0000000000aa';

set local role authenticated;
set local request.jwt.claims = '{"sub":"77770000-0000-4000-8000-00000000000b","role":"authenticated"}';

select pg_temp.refused(
  $$ insert into houses (event_id, owner_name, status)
     values ((select id from ev), 'Added after finishing', 'entered') $$,
  'a finished team cannot add another house (D73)');

select pg_temp.check('and no such house exists',
  (select count(*)::text from houses where owner_name = 'Added after finishing'), '0');

select pg_temp.refused(
  $$ insert into rangoli_scores (house_id, judge_team_id, mark)
     values ('77770000-0000-4000-8000-000000000001',
             '77770000-0000-4000-8000-0000000000aa', 99) $$,
  'nor change a mark');

-- A judge cannot reopen themselves.
select pg_temp.refused(
  $$ select rangoli_reopen('77770000-0000-4000-8000-0000000000aa') $$,
  'a judge cannot reopen their own team (D74)');

reset role;
select set_config('request.jwt.claims', '', true);


-- ===== D74: the admin can, and it is written down =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"77770000-0000-4000-8000-00000000000a","role":"authenticated"}';

select pg_temp.check('the admin reopens the team (D74)',
  (select rangoli_reopen('77770000-0000-4000-8000-0000000000aa',
                         'found one more street')::text), 'true');

select pg_temp.check('reopening twice says there was nothing to undo',
  (select rangoli_reopen('77770000-0000-4000-8000-0000000000aa')::text), 'false');

reset role;
select set_config('request.jwt.claims', '', true);

select pg_temp.check('the team is open again',
  (select (submitted_at is null)::text from judge_teams
    where id = '77770000-0000-4000-8000-0000000000aa'), 'true');

select pg_temp.check('and the reopen is on the record with a reason',
  (select reason from audit_log
    where entity = 'judge_teams' and action = 'reopen'
    order by at desc limit 1), 'found one more street');


-- ===== D75 + D77: publishing writes every house, with its average =====
update judge_teams set submitted_at = now() where event_id = (select id from ev);

set local role authenticated;
set local request.jwt.claims = '{"sub":"77770000-0000-4000-8000-00000000000a","role":"authenticated"}';

select pg_temp.check('publishing writes all five houses, not the top three (D75)',
  (select written::text from rangoli_publish((select id from ev))), '5');

reset role;
select set_config('request.jwt.claims', '', true);

select pg_temp.check('and every one of them is published',
  (select count(*)::text from results r
     join competitions c on c.id = r.competition_id
    where c.event_id = (select id from ev) and c.type = 'judged'
      and r.status = 'published'), '5');

select pg_temp.check('the top house carries its average (D77)',
  (select score::text from results r
     join competitions c on c.id = r.competition_id
    where c.event_id = (select id from ev) and c.type = 'judged'
      and r.position = 1), '94.00');

select pg_temp.check('the last place carries its own',
  (select score::text from results r
     join competitions c on c.id = r.competition_id
    where c.event_id = (select id from ev) and c.type = 'judged'
      and r.position = 5), '74.00');


-- ===== D74: once published, reopening is refused =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"77770000-0000-4000-8000-00000000000a","role":"authenticated"}';

select pg_temp.refused(
  $$ select rangoli_reopen('77770000-0000-4000-8000-0000000000aa') $$,
  'a team cannot be reopened after the result is published (D74)');

select pg_temp.check('the admin can still see who gave what',
  (select count(*)::text from rangoli_breakdown((select id from ev))), '10');

select pg_temp.check('and the breakdown names the team',
  (select team_name from rangoli_breakdown((select id from ev))
    where place = 1 order by team_name limit 1), 'Gap team A');

reset role;
select set_config('request.jwt.claims', '', true);


-- ===== D76: the public sees names and places, never a judge's mark =====
set local role anon;
select set_config('request.jwt.claims', '', true);

select pg_temp.blocked(
  $$ select mark from rangoli_scores $$,
  'the public cannot read a single judge mark (D76)');

select pg_temp.refused(
  $$ select * from rangoli_breakdown((select id from events where is_active limit 1)) $$,
  'nor call the breakdown');

select pg_temp.refused(
  $$ select * from rangoli_standings((select id from events where is_active limit 1)) $$,
  'nor the standings');

select pg_temp.check('but the published places are public',
  (select count(*)::text from results where status = 'published'), '5');

reset role;

rollback;
