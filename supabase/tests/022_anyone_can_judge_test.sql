-- =====================================================================
-- D102 check - a judge team is a sheet and a pen, not a rank.
--
-- Three or four teams walk the village on the morning, and who walks
-- with them is whoever is free. This proves that putting the organiser
-- of the rope pulling on a kolam team lets him mark houses for that
-- team, without taking his own screen away from him - and that nothing
-- the old rule protected has been given up: a team still sees only its
-- own marks, a person on no team can mark nothing, and somebody whose
-- only role is judge is still never left without a team.
--
-- Every row must say PASS. Rolls itself back.
-- =====================================================================

begin;

-- These rows were written out of a hundred, and the scale is the
-- admin's now (D106). Say so, inside the transaction: the clearing and
-- the setting both go when this rolls back.
delete from rangoli_scores;
update competitions set mark_out_of = 100 where type = 'judged';

alter table profiles drop constraint if exists profiles_id_fkey;

insert into profiles (id, phone, full_name, role, judge_team_id) values
  ('77770000-0000-4000-8000-000000000001', '9700000001', 'Rope organiser', 'organiser', null),
  ('77770000-0000-4000-8000-000000000002', '9700000002', 'The admin',      'admin',     null),
  ('77770000-0000-4000-8000-000000000003', '9700000003', 'Plain judge',    'judge',
   'da000000-0000-4000-8000-000000000002'),
  ('77770000-0000-4000-8000-000000000004', '9700000004', 'Nobody',         'organiser', null);

insert into houses (event_id, owner_name, house_no)
select id, 'Kolam house A', 'T-101' from events where year = 2027;
insert into houses (event_id, owner_name, house_no)
select id, 'Kolam house B', 'T-102' from events where year = 2027;

create function pg_temp.check(label text, got bigint, want bigint) returns text language sql as $$
  select case when got = want then 'PASS - ' else 'FAIL (saw ' || got || ', expected ' || want || ') - ' end || label
$$;

create function pg_temp.refused(stmt text, label text) returns text language plpgsql as $$
declare n bigint;
begin
  execute stmt;
  get diagnostics n = row_count;
  if n = 0 then return 'PASS - ' || label; end if;
  return 'FAIL - ' || label || ' (' || n || ' row(s) went through)';
exception when others then
  return 'PASS - ' || label;
end $$;

create function pg_temp.allowed(stmt text, label text) returns text language plpgsql as $$
declare n bigint;
begin
  execute stmt;
  get diagnostics n = row_count;
  if n > 0 then return 'PASS - ' || label; end if;
  return 'FAIL - ' || label || ' (nothing changed)';
exception when others then
  return 'FAIL - ' || label || ' (' || sqlerrm || ')';
end $$;

create function pg_temp.as_user(p_id text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
end $$;


-- ===== the constraint keeps the half that was worth keeping =====
select pg_temp.refused($$
  update profiles set judge_team_id = null
   where id = '77770000-0000-4000-8000-000000000003'
$$, 'somebody whose only role is judge cannot be left without a team');

select pg_temp.allowed($$
  update profiles set judge_team_id = 'da000000-0000-4000-8000-000000000001'
   where id = '77770000-0000-4000-8000-000000000001'
$$, 'but an organiser can be put on one');

select pg_temp.allowed($$
  update profiles set judge_team_id = 'da000000-0000-4000-8000-000000000001'
   where id = '77770000-0000-4000-8000-000000000002'
$$, 'and so can the admin');


-- ===== the organiser marks for the team he walks with =====
select pg_temp.as_user('77770000-0000-4000-8000-000000000001');
set local role authenticated;

select pg_temp.check(
  'his team is read from the team he is on, not from his role',
  (select count(*) from judge_teams where id = current_judge_team()), 1);

select pg_temp.allowed($$
  insert into rangoli_scores (house_id, judge_team_id, mark)
  select h.id, 'da000000-0000-4000-8000-000000000001', 82
    from houses h where h.house_no = 'T-101'
$$, 'an organiser on a team can mark a house for that team');

select pg_temp.refused($$
  insert into rangoli_scores (house_id, judge_team_id, mark)
  select h.id, 'da000000-0000-4000-8000-000000000002', 95
    from houses h where h.house_no = 'T-102'
$$, 'but never under another teams name');

select pg_temp.allowed($$
  insert into houses (event_id, owner_name, house_no)
  select id, 'Added on the round', 'T-103' from events where year = 2027
$$, 'and can add a house found on the round');


-- ===== another team still cannot see it =====
reset role;
select pg_temp.as_user('77770000-0000-4000-8000-000000000003');
set local role authenticated;

select pg_temp.check(
  'a different team sees none of those marks before everybody has sent',
  (select count(*) from rangoli_scores
    where judge_team_id = 'da000000-0000-4000-8000-000000000001'), 0);


-- ===== somebody on no team can do nothing =====
reset role;
select pg_temp.as_user('77770000-0000-4000-8000-000000000004');
set local role authenticated;

select pg_temp.check(
  'an organiser on no team has no team',
  (select count(*) from judge_teams where id = current_judge_team()), 0);

select pg_temp.refused($$
  insert into rangoli_scores (house_id, judge_team_id, mark)
  select h.id, 'da000000-0000-4000-8000-000000000001', 70
    from houses h where h.house_no = 'T-102'
$$, 'and cannot mark anything at all');

select pg_temp.refused($$
  insert into houses (event_id, owner_name, house_no)
  select id, 'Should not appear', 'T-104' from events where year = 2027
$$, 'nor add a house');

reset role;
rollback;
