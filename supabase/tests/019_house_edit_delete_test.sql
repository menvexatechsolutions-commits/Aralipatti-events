-- =====================================================================
-- D81, D82 checks — who may change a house, and what a delete does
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

create temp table ev as select id from events where is_active limit 1;
grant select on ev to public;

-- A clean board inside this transaction.
update judge_teams set submitted_at = null where event_id = (select id from ev);
update profiles set judge_team_id = null where judge_team_id is not null;
delete from rangoli_scores where house_id in (select id from houses where event_id = (select id from ev));
alter table results disable trigger results_protect_published;
delete from results where house_id in (select id from houses where event_id = (select id from ev));
alter table results enable trigger results_protect_published;
delete from houses where event_id = (select id from ev);
delete from judge_teams where event_id = (select id from ev);

insert into judge_teams (id, event_id, name) values
  ('44440000-0000-4000-8000-0000000000aa', (select id from ev), 'Fix team A'),
  ('44440000-0000-4000-8000-0000000000bb', (select id from ev), 'Fix team B');

insert into profiles (id, phone, full_name, role, judge_team_id) values
  ('44440000-0000-4000-8000-00000000000a', '9700000001', 'Fix admin', 'admin', null),
  ('44440000-0000-4000-8000-00000000000e', '9700000002', 'Fix judge', 'judge',
   '44440000-0000-4000-8000-0000000000aa');

insert into houses (id, event_id, owner_name, house_no, status) values
  ('44440000-0000-4000-8000-000000000101', (select id from ev), 'Murugan', '12', 'entered'),
  ('44440000-0000-4000-8000-000000000102', (select id from ev), 'Lakshmi', '13', 'entered');


-- ===== D81: a judge may fix a house nobody has marked =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"44440000-0000-4000-8000-00000000000e","role":"authenticated"}';

select pg_temp.allowed(
  $$ update houses set owner_name = 'Muruganandham', house_no = '12/3'
      where id = '44440000-0000-4000-8000-000000000101' $$,
  'a judge fixes a name nobody has marked yet (D81)');

-- ...but not into another event, and not its identity.
select pg_temp.refused(
  $$ update houses set event_id = gen_random_uuid()
      where id = '44440000-0000-4000-8000-000000000101' $$,
  'a judge cannot move a house to another event');

reset role;
select set_config('request.jwt.claims', '', true);

select pg_temp.check('the fix stuck',
  (select owner_name from houses where id = '44440000-0000-4000-8000-000000000101'),
  'Muruganandham');

select pg_temp.check('and the door number with it',
  (select house_no from houses where id = '44440000-0000-4000-8000-000000000101'), '12/3');


-- ===== once a mark lands, it is the admin's =====
insert into rangoli_scores (house_id, judge_team_id, mark) values
  ('44440000-0000-4000-8000-000000000101', '44440000-0000-4000-8000-0000000000bb', 88);

set local role authenticated;
set local request.jwt.claims = '{"sub":"44440000-0000-4000-8000-00000000000e","role":"authenticated"}';

-- Denied by the policy, which changes no rows rather than raising.
update houses set owner_name = 'Somebody else'
 where id = '44440000-0000-4000-8000-000000000101';

reset role;
select set_config('request.jwt.claims', '', true);

select pg_temp.check('a judge cannot rename a house another team has marked (D81)',
  (select owner_name from houses where id = '44440000-0000-4000-8000-000000000101'),
  'Muruganandham');


-- ===== a finished team is finished with the list too =====
update judge_teams set submitted_at = now()
 where id = '44440000-0000-4000-8000-0000000000aa';

set local role authenticated;
set local request.jwt.claims = '{"sub":"44440000-0000-4000-8000-00000000000e","role":"authenticated"}';

-- RLS does not raise on a write it disallows; it changes no rows. An
-- exception test would call that a pass going through, so count instead.
update houses set owner_name = 'Late change'
 where id = '44440000-0000-4000-8000-000000000102';

reset role;
select set_config('request.jwt.claims', '', true);

select pg_temp.check('a team that has sent its marks cannot fix a house either (D73)',
  (select owner_name from houses where id = '44440000-0000-4000-8000-000000000102'),
  'Lakshmi');


-- ===== the admin still can, marked or not =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"44440000-0000-4000-8000-00000000000a","role":"authenticated"}';

select pg_temp.allowed(
  $$ update houses set owner_name = 'Murugan A'
      where id = '44440000-0000-4000-8000-000000000101' $$,
  'the admin corrects a marked house (D81)');

reset role;
select set_config('request.jwt.claims', '', true);

select pg_temp.check('and one edit is all it takes - the mark follows the house',
  (select count(*)::text from rangoli_scores
    where house_id = '44440000-0000-4000-8000-000000000101'), '1');


-- ===== D82: deleting a marked house does not eat the marks =====
select pg_temp.refused(
  $$ delete from houses where id = '44440000-0000-4000-8000-000000000101' $$,
  'a house with marks against it cannot be deleted (D82)');

select pg_temp.check('the house is still there',
  (select count(*)::text from houses
    where id = '44440000-0000-4000-8000-000000000101'), '1');

select pg_temp.check('and so is the mark',
  (select count(*)::text from rangoli_scores
    where house_id = '44440000-0000-4000-8000-000000000101'), '1');

-- The refusal has to be a sentence an admin can act on, not a
-- constraint name. Checked by reading it.
create function pg_temp.why(stmt text) returns text language plpgsql as $$
begin execute stmt; return '(it went through)';
exception when others then return sqlerrm; end $$;

select pg_temp.check('the refusal names the house, the marks and the teams',
  (select case when pg_temp.why(
       $q$ delete from houses where id = '44440000-0000-4000-8000-000000000101' $q$)
     like 'Murugan A has 1 mark(s) from 1 judge team(s).%' then 'yes' else 'no' end),
  'yes');


-- ===== an unmarked duplicate still goes =====
select pg_temp.allowed(
  $$ delete from houses where id = '44440000-0000-4000-8000-000000000102' $$,
  'an unmarked duplicate can still be removed');

select pg_temp.check('and it is gone',
  (select count(*)::text from houses
    where id = '44440000-0000-4000-8000-000000000102'), '0');


-- ===== a house in a published result is refused too =====
insert into results (competition_id, position, house_id, status,
                     recorded_by, approved_by, approved_at)
select c.id, 1, '44440000-0000-4000-8000-000000000101', 'published',
       '44440000-0000-4000-8000-00000000000a',
       '44440000-0000-4000-8000-00000000000a', now()
  from competitions c
 where c.event_id = (select id from ev) and c.type = 'judged' limit 1;

delete from rangoli_scores where house_id = '44440000-0000-4000-8000-000000000101';

select pg_temp.refused(
  $$ delete from houses where id = '44440000-0000-4000-8000-000000000101' $$,
  'a house standing in a published result cannot be deleted (D82)');

rollback;

-- =====================================================================
-- The blind-policy bug, kept as its own check.
--
-- The rule is "while NOBODY has marked it". Asked inline in a policy it
-- quietly became "while MY team has not marked it", because a judge can
-- only read their own team's marks and a policy body runs as the
-- caller. Team A could then call a house empty after team B had scored
-- it - exactly what the rule exists to stop.
-- =====================================================================

begin;

-- Second transaction, same assumption as the first (D106).
delete from rangoli_scores;
update competitions set mark_out_of = 100 where type = 'judged';

alter table profiles drop constraint profiles_id_fkey;
alter table profiles drop constraint profiles_judge_team_shape;

create function pg_temp.check(label text, got text, want text) returns text language sql as $$
  select case when got is not distinct from want
              then 'PASS — ' else 'FAIL (saw ' || coalesce(got,'null')
                   || ', expected ' || coalesce(want,'null') || ') — ' end || label
$$;

create temp table ev2 as select id from events where is_active limit 1;
grant select on ev2 to public;

update judge_teams set submitted_at = null where event_id = (select id from ev2);
update profiles set judge_team_id = null where judge_team_id is not null;
delete from rangoli_scores where house_id in (select id from houses where event_id = (select id from ev2));
alter table results disable trigger results_protect_published;
delete from results where house_id in (select id from houses where event_id = (select id from ev2));
alter table results enable trigger results_protect_published;
delete from houses where event_id = (select id from ev2);
delete from judge_teams where event_id = (select id from ev2);

insert into judge_teams (id, event_id, name) values
  ('33330000-0000-4000-8000-0000000000aa', (select id from ev2), 'Blind A'),
  ('33330000-0000-4000-8000-0000000000bb', (select id from ev2), 'Blind B');

insert into profiles (id, phone, full_name, role, judge_team_id) values
  ('33330000-0000-4000-8000-00000000000e', '9800000001', 'Blind judge A', 'judge',
   '33330000-0000-4000-8000-0000000000aa');

insert into houses (id, event_id, owner_name, status) values
  ('33330000-0000-4000-8000-000000000101', (select id from ev2), 'Kolam here', 'entered');

-- Team B has been and scored it. Team A has not, and cannot see it.
insert into rangoli_scores (house_id, judge_team_id, mark) values
  ('33330000-0000-4000-8000-000000000101', '33330000-0000-4000-8000-0000000000bb', 76);

set local role authenticated;
set local request.jwt.claims = '{"sub":"33330000-0000-4000-8000-00000000000e","role":"authenticated"}';

select pg_temp.check('team A genuinely cannot see team B''s mark',
  (select count(*)::text from rangoli_scores
    where house_id = '33330000-0000-4000-8000-000000000101'), '0');

-- ...and must still be refused, despite not being able to see it.
update houses set status = 'did_not_enter'
 where id = '33330000-0000-4000-8000-000000000101';

update houses set owner_name = 'Renamed behind their back'
 where id = '33330000-0000-4000-8000-000000000101';

reset role;
select set_config('request.jwt.claims', '', true);

select pg_temp.check('a judge cannot call a house empty after another team scored it',
  (select status::text from houses where id = '33330000-0000-4000-8000-000000000101'), 'entered');

select pg_temp.check('nor rename it',
  (select owner_name from houses where id = '33330000-0000-4000-8000-000000000101'),
  'Kolam here');

select pg_temp.check('and the mark is exactly where team B left it',
  (select mark::text from rangoli_scores
    where house_id = '33330000-0000-4000-8000-000000000101'), '76');

rollback;
