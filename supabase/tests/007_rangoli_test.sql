-- =====================================================================
-- Phase 4 check — rangoli: the shared house list, the sealed marks,
-- and the average that replaces the calculation meeting.
--
-- Every row must say PASS. Rolls itself back, so it can be run against
-- the live database without leaving a house or a mark behind.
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
declare n bigint;
begin
  execute stmt;
  get diagnostics n = row_count;
  if n = 0 then return 'PASS — ' || label; end if;
  return 'FAIL — ' || label || ' (' || n || ' row(s) went through)';
exception when others then
  return 'PASS — ' || label;
end $$;

create function pg_temp.allowed(stmt text, label text) returns text language plpgsql as $$
declare n bigint;
begin
  execute stmt;
  get diagnostics n = row_count;
  if n > 0 then return 'PASS — ' || label; end if;
  return 'FAIL — ' || label || ' (nothing changed)';
exception when others then
  return 'FAIL — ' || label || ' (' || sqlerrm || ')';
end $$;

create function pg_temp.as_user(p_id text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
end $$;


-- ===== the people =====
-- Three judge teams, so "some teams marked it" is a real case, plus an
-- admin to watch the progress.
with e as (select id from events where is_active limit 1)
insert into judge_teams (id, event_id, name) select x.id, e.id, x.nm from e,
  (values ('77770000-0000-4000-8000-000000000001'::uuid, 'Test team 1'),
          ('77770000-0000-4000-8000-000000000002'::uuid, 'Test team 2'),
          ('77770000-0000-4000-8000-000000000003'::uuid, 'Test team 3')) as x(id, nm);

insert into profiles (id, phone, full_name, role, judge_team_id) values
  ('66660000-0000-4000-8000-000000000001', '9400000001', 'Judge 1', 'judge', '77770000-0000-4000-8000-000000000001'),
  ('66660000-0000-4000-8000-000000000002', '9400000002', 'Judge 2', 'judge', '77770000-0000-4000-8000-000000000002'),
  ('66660000-0000-4000-8000-000000000003', '9400000003', 'Judge 3', 'judge', '77770000-0000-4000-8000-000000000003');
insert into profiles (id, phone, full_name, role) values
  ('66660000-0000-4000-8000-000000000009', '9400000009', 'The admin', 'admin');

-- Any judge teams that already exist would muddy "all teams submitted",
-- so mark the real ones as finished for the length of this test.
update judge_teams set submitted_at = now()
 where id not in ('77770000-0000-4000-8000-000000000001',
                  '77770000-0000-4000-8000-000000000002',
                  '77770000-0000-4000-8000-000000000003');


-- ===== team 1 walks the street and adds houses =====
select pg_temp.as_user('66660000-0000-4000-8000-000000000001');
set local role authenticated;

select pg_temp.allowed($$
  insert into houses (id, event_id, owner_name, house_no, owner_phone, street)
  select ('d0000000-0000-4000-8000-00000000000' || n)::uuid,
         (select id from events where is_active limit 1),
         x.nm, x.hn, x.ph, 'Test street'
    from (values (1,'Test Murugan','T12/3','9811100001'),
                 (2,'Test Lakshmi','T12/4','9811100002'),
                 (3,'Test Saroja', null,    null),
                 (4,'Test Kamala', 'T14',  '9811100004'),
                 (5,'Test Devi',   'T15',  '9811100005')) as x(n, nm, hn, ph);
$$, 'a judge adds houses as the team walks (D29)');

select pg_temp.allowed($$
  insert into rangoli_scores (house_id, judge_team_id, mark) values
    ('d0000000-0000-4000-8000-000000000001','77770000-0000-4000-8000-000000000001', 90),
    ('d0000000-0000-4000-8000-000000000002','77770000-0000-4000-8000-000000000001', 70),
    ('d0000000-0000-4000-8000-000000000003','77770000-0000-4000-8000-000000000001', 60);
$$, 'team 1 marks three of them');

-- Team 4 never reached Kamala's house, which is the D30 case.
select pg_temp.allowed($$
  update houses set status = 'did_not_enter'
   where id = 'd0000000-0000-4000-8000-000000000004';
$$, 'a judge records a house with no kolam while nobody has marked it (D22)');


-- ===== team 2 arrives and finds the houses already there =====
select pg_temp.as_user('66660000-0000-4000-8000-000000000002');

select pg_temp.check('team 2 finds the house by its mobile number (D33)',
  (select owner_name from find_similar_houses(
     (select id from events where is_active limit 1), '9811100001', null, null) limit 1),
  'Test Murugan');

select pg_temp.check('team 2 cannot see team 1''s mark before everyone submits (D2)',
  (select count(*)::text from rangoli_scores
    where judge_team_id = '77770000-0000-4000-8000-000000000001'),
  '0');

select pg_temp.allowed($$
  insert into rangoli_scores (house_id, judge_team_id, mark) values
    ('d0000000-0000-4000-8000-000000000001','77770000-0000-4000-8000-000000000002', 80),
    ('d0000000-0000-4000-8000-000000000002','77770000-0000-4000-8000-000000000002', 60);
$$, 'team 2 marks the same houses');

-- Kamala's house had no kolam when team 1 passed; team 2 sees one and marks it.
select pg_temp.allowed($$
  insert into rangoli_scores (house_id, judge_team_id, mark) values
    ('d0000000-0000-4000-8000-000000000004','77770000-0000-4000-8000-000000000002', 75),
    ('d0000000-0000-4000-8000-000000000005','77770000-0000-4000-8000-000000000002', 75);
$$, 'team 2 marks the house team 1 called empty, and one more');

select pg_temp.check('a mark brings that house back into the ranking',
  (select status::text from houses where id = 'd0000000-0000-4000-8000-000000000004'),
  'entered');

select pg_temp.refused($$
  update houses set status = 'did_not_enter'
   where id = 'd0000000-0000-4000-8000-000000000001';
$$, 'a judge cannot call a house empty once a team has marked it');


-- ===== team 3 marks only one house =====
select pg_temp.as_user('66660000-0000-4000-8000-000000000003');

select pg_temp.allowed($$
  insert into rangoli_scores (house_id, judge_team_id, mark) values
    ('d0000000-0000-4000-8000-000000000001','77770000-0000-4000-8000-000000000003', 100);
$$, 'team 3 marks one house only');


-- ===== the admin watches, and sees counts but never a mark =====
select pg_temp.as_user('66660000-0000-4000-8000-000000000009');

select pg_temp.check('the admin sees how many houses team 1 has marked',
  (select marked::text from rangoli_progress((select id from events where is_active limit 1))
    where team_id = '77770000-0000-4000-8000-000000000001'),
  '3');

select pg_temp.check('the averages stay hidden while a team is still judging (D26)',
  (select count(*)::text from rangoli_standings((select id from events where is_active limit 1))),
  '0');


-- ===== everyone finishes =====
select pg_temp.as_user('66660000-0000-4000-8000-000000000001');
select pg_temp.allowed($$ update judge_teams set submitted_at = now()
  where id = '77770000-0000-4000-8000-000000000001' $$, 'team 1 sends its marks');

select pg_temp.as_user('66660000-0000-4000-8000-000000000002');
select pg_temp.allowed($$ update judge_teams set submitted_at = now()
  where id = '77770000-0000-4000-8000-000000000002' $$, 'team 2 sends its marks');

select pg_temp.refused($$
  insert into rangoli_scores (house_id, judge_team_id, mark) values
    ('d0000000-0000-4000-8000-000000000003','77770000-0000-4000-8000-000000000002', 95);
$$, 'a team cannot add a mark after it has sent them');

select pg_temp.as_user('66660000-0000-4000-8000-000000000003');
select pg_temp.allowed($$ update judge_teams set submitted_at = now()
  where id = '77770000-0000-4000-8000-000000000003' $$, 'team 3 sends its marks');


-- ===== the calculation that used to be a meeting =====
select pg_temp.as_user('66660000-0000-4000-8000-000000000009');

-- Murugan: 90, 80, 100 from three teams -> 90.00
select pg_temp.check('a house every team marked is averaged over all three',
  (select average::text || ' over ' || teams_counted
     from rangoli_standings((select id from events where is_active limit 1))
    where owner_name = 'Test Murugan'),
  '90.00 over 3');

-- Saroja: 60 from team 1 alone. D30 — she still competes, on the one mark.
select pg_temp.check('a house only one team reached is averaged over that one team (D30)',
  (select average::text || ' over ' || teams_counted
     from rangoli_standings((select id from events where is_active limit 1))
    where owner_name = 'Test Saroja'),
  '60.00 over 1');

-- Lakshmi: 70 and 60 -> 65.00. Not 43.33, which is what dividing by three
-- would give, and which is the mistake this whole decision exists to stop.
select pg_temp.check('a missing team is not counted as a zero',
  (select average::text from rangoli_standings((select id from events where is_active limit 1))
    where owner_name = 'Test Lakshmi'),
  '65.00');

select pg_temp.check('Murugan comes first',
  (select owner_name from rangoli_standings((select id from events where is_active limit 1))
    where place = 1 and owner_name like 'Test %'),
  'Test Murugan');


-- ===== a tie =====
-- Kamala and Devi both average 75, which is second place. The marks are
-- sealed by now, so the tie has to come from the marks themselves — which
-- is exactly how it will arrive on the day.
select pg_temp.check('a tie inside the prize places is flagged (D26)',
  (select count(*)::text from rangoli_ties(
     (select id from events where is_active limit 1), 3)),
  '1');


-- ===== the public =====
set local role anon;
select set_config('request.jwt.claims', null, true);

select pg_temp.check('the public cannot read a house''s mobile number (D32)',
  (select case when count(*) = 0 then 'refused' else 'leaked' end
     from (select 1) z where exists (
       select 1 from information_schema.column_privileges
        where table_name = 'houses' and column_name = 'owner_phone' and grantee = 'anon')),
  'refused');

rollback;
