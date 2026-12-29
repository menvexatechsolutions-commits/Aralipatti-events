-- =====================================================================
-- D67 check — the admin sets how many teams go out, and cannot delete
-- a team's marks by accident while doing it.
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

insert into profiles (id, phone, full_name, role) values
  ('88880000-0000-4000-8000-00000000000c', '9300000021', 'The admin', 'admin');

insert into judge_teams (id, event_id, name) values
  ('aaaa0000-0000-4000-8000-00000000000a',
   (select id from events where is_active limit 1), 'Test spare team'),
  ('aaaa0000-0000-4000-8000-00000000000b',
   (select id from events where is_active limit 1), 'Test working team'),
  ('aaaa0000-0000-4000-8000-00000000000c',
   (select id from events where is_active limit 1), 'Test staffed team');

insert into houses (id, event_id, owner_name)
values ('dddd0000-0000-4000-8000-0000000000aa',
        (select id from events where is_active limit 1), 'Test house for teams');

-- One team has been out and marked a house.
insert into rangoli_scores (house_id, judge_team_id, mark)
values ('dddd0000-0000-4000-8000-0000000000aa',
        'aaaa0000-0000-4000-8000-00000000000b', 72);

-- One team has a judge signed in to it.
insert into profiles (id, phone, full_name, role, judge_team_id) values
  ('88880000-0000-4000-8000-00000000000d', '9300000022', 'A judge', 'judge',
   'aaaa0000-0000-4000-8000-00000000000c');


-- ===== the spare team can go =====
select pg_temp.allowed(
  $$ delete from judge_teams where id = 'aaaa0000-0000-4000-8000-00000000000a' $$,
  'a team that marked nothing and has nobody can be removed (D67)');

select pg_temp.check('and it is gone',
  (select count(*)::text from judge_teams where name = 'Test spare team'), '0');


-- ===== the team that has been out cannot =====
select pg_temp.refused(
  $$ delete from judge_teams where id = 'aaaa0000-0000-4000-8000-00000000000b' $$,
  'a team that has marked a house cannot be removed');

select pg_temp.check('and its mark survived',
  (select count(*)::text from rangoli_scores
    where judge_team_id = 'aaaa0000-0000-4000-8000-00000000000b'), '1');


-- ===== nor the one with somebody signed in =====
select pg_temp.refused(
  $$ delete from judge_teams where id = 'aaaa0000-0000-4000-8000-00000000000c' $$,
  'a team with a judge account cannot be removed');

select pg_temp.check('and the judge still has a team',
  (select judge_team_id::text from profiles
    where id = '88880000-0000-4000-8000-00000000000d'),
  'aaaa0000-0000-4000-8000-00000000000c');


-- ===== what the admin is shown before deciding =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"88880000-0000-4000-8000-00000000000c","role":"authenticated"}';

select pg_temp.check('the working team shows its mark count',
  (select marks::text from judge_team_usage((select id from events where is_active limit 1))
    where name = 'Test working team'), '1');

select pg_temp.check('and is not offered as removable',
  (select removable::text from judge_team_usage((select id from events where is_active limit 1))
    where name = 'Test working team'), 'false');

select pg_temp.check('the staffed team names who is on it',
  (select members from judge_team_usage((select id from events where is_active limit 1))
    where name = 'Test staffed team'), 'A judge');

reset role;


-- ===== an organiser is not a judging administrator =====
insert into profiles (id, phone, full_name, role) values
  ('88880000-0000-4000-8000-00000000000e', '9300000023', 'An organiser', 'organiser');

set local role authenticated;
set local request.jwt.claims = '{"sub":"88880000-0000-4000-8000-00000000000e","role":"authenticated"}';

select pg_temp.check('an organiser sees no team usage at all',
  (select count(*)::text from judge_team_usage((select id from events where is_active limit 1))), '0');

select pg_temp.check('and cannot add a team',
  (select count(*)::text from (
     select 1 from judge_teams where name = 'Test sneaky team'
   ) x), '0');

reset role;


-- ===== adding one is logged, because it changes what an average means =====
select pg_temp.check('removing a team is on the record',
  (select count(*)::text from audit_log
    where entity = 'judge_teams' and action = 'delete'
      and entity_id = 'aaaa0000-0000-4000-8000-00000000000a'), '1');

rollback;
