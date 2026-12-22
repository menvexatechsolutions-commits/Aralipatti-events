-- =====================================================================
-- Phase 6 check — registration, and who may do it.
--
-- Every row must say PASS. Rolls itself back, so it can be run against
-- the live database without leaving a team behind.
-- =====================================================================

begin;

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


-- Cricket to one organiser, volleyball to another.
insert into profiles (id, phone, full_name, role) values
  ('99990000-0000-4000-8000-000000000001', '9200000001', 'Cricket organiser',    'organiser'),
  ('99990000-0000-4000-8000-000000000002', '9200000002', 'Volleyball organiser', 'organiser'),
  ('99990000-0000-4000-8000-000000000009', '9200000009', 'The admin',            'admin');

update competitions set organiser_id = '99990000-0000-4000-8000-000000000001'
 where name_en = 'Cricket';
update competitions set organiser_id = '99990000-0000-4000-8000-000000000002'
 where name_en = 'Volleyball';


-- ===== the cricket organiser registers a team =====
select pg_temp.as_user('99990000-0000-4000-8000-000000000001');
set local role authenticated;

select pg_temp.allowed($$
  insert into teams (id, competition_id, name, captain_name, street)
  select 'aaaa0000-0000-4000-8000-000000000001',
         (select id from competitions where name_en = 'Cricket'),
         'Test Eleven', 'Test Raja', 'Test street';
$$, 'the cricket organiser registers a cricket team');

select pg_temp.allowed($$
  insert into team_members (team_id, plain_name) values
    ('aaaa0000-0000-4000-8000-000000000001', 'Test Raja'),
    ('aaaa0000-0000-4000-8000-000000000001', 'Test Kumar'),
    ('aaaa0000-0000-4000-8000-000000000001', 'Test Selvam');
$$, 'and types the whole squad');

select pg_temp.check('the squad is linked to its competition automatically',
  (select count(distinct competition_id)::text from team_members
    where team_id = 'aaaa0000-0000-4000-8000-000000000001'),
  '1');

select pg_temp.allowed($$
  insert into registrations (competition_id, team_id)
  select (select id from competitions where name_en = 'Cricket'),
         'aaaa0000-0000-4000-8000-000000000001';
$$, 'the team is registered for the competition');


-- ===== one player, one team =====
select pg_temp.allowed($$
  insert into teams (id, competition_id, name, captain_name)
  select 'aaaa0000-0000-4000-8000-000000000002',
         (select id from competitions where name_en = 'Cricket'),
         'Test Strikers', 'Test Vel';
$$, 'a second cricket team is registered');

select pg_temp.refused($$
  insert into team_members (team_id, plain_name)
  values ('aaaa0000-0000-4000-8000-000000000002', 'test  KUMAR');
$$, 'the same player cannot be in two teams of one competition');

select pg_temp.allowed($$
  insert into team_members (team_id, plain_name)
  values ('aaaa0000-0000-4000-8000-000000000002', 'Test Anand');
$$, 'a different player is fine');


-- ===== not your competition =====
select pg_temp.refused($$
  insert into teams (competition_id, name)
  select (select id from competitions where name_en = 'Volleyball'), 'Test Intruders';
$$, 'the cricket organiser cannot register a volleyball team');

select pg_temp.refused($$
  update teams set name = 'Renamed' where id = 'aaaa0000-0000-4000-8000-000000000001'
     and false;
$$, 'control: a no-op update changes nothing');


-- ===== the volleyball organiser cannot touch cricket =====
select pg_temp.as_user('99990000-0000-4000-8000-000000000002');

select pg_temp.refused($$
  update teams set name = 'Stolen' where id = 'aaaa0000-0000-4000-8000-000000000001';
$$, 'another organiser cannot rename a cricket team');

select pg_temp.refused($$
  delete from team_members where team_id = 'aaaa0000-0000-4000-8000-000000000001';
$$, 'another organiser cannot remove a cricket player');

select pg_temp.check('but they can see the squad, so a dispute can be settled',
  (select count(*)::text from team_members
    where team_id = 'aaaa0000-0000-4000-8000-000000000001'),
  '3');

select pg_temp.allowed($$
  insert into teams (competition_id, name, captain_name)
  select (select id from competitions where name_en = 'Volleyball'), 'Test Spikers', 'Test Mani';
$$, 'the volleyball organiser registers their own team');


-- ===== pot breaking: a person, not a team =====
select pg_temp.as_user('99990000-0000-4000-8000-000000000009');

update competitions set organiser_id = '99990000-0000-4000-8000-000000000001'
 where name_en = 'Pot breaking';

select pg_temp.as_user('99990000-0000-4000-8000-000000000001');

select pg_temp.allowed($$
  insert into participants (id, event_id, name, father_name, age, gender)
  select 'bbbb0000-0000-4000-8000-000000000001',
         (select id from events where is_active limit 1),
         'Test Player', 'Test Father', 24, 'boy';
$$, 'an organiser adds a person');

select pg_temp.allowed($$
  insert into registrations (competition_id, participant_id)
  select (select id from competitions where name_en = 'Pot breaking'),
         'bbbb0000-0000-4000-8000-000000000001';
$$, 'and registers them for pot breaking');

select pg_temp.allowed($$
  update participants set name = 'Test Player Fixed'
   where id = 'bbbb0000-0000-4000-8000-000000000001';
$$, 'an organiser may fix a typo in someone only in their own competition');


-- ===== once that person is in somebody else's competition too =====
select pg_temp.as_user('99990000-0000-4000-8000-000000000009');
select pg_temp.allowed($$
  insert into registrations (competition_id, participant_id)
  select (select id from competitions where name_en = 'Volleyball'),
         'bbbb0000-0000-4000-8000-000000000001';
$$, 'the admin registers that person elsewhere too');

select pg_temp.as_user('99990000-0000-4000-8000-000000000001');
select pg_temp.refused($$
  update participants set name = 'Renamed Again'
   where id = 'bbbb0000-0000-4000-8000-000000000001';
$$, 'now a rename would reach another organiser''s list, so it is refused');


-- ===== the public =====
set local role anon;
select set_config('request.jwt.claims', null, true);

select pg_temp.check('the public sees a team name',
  (select name from teams where id = 'aaaa0000-0000-4000-8000-000000000001'),
  'Test Eleven');

select pg_temp.refused($$
  select captain_name from teams where id = 'aaaa0000-0000-4000-8000-000000000001';
$$, 'the public does not see the captain''s name');

select pg_temp.refused($$
  select * from team_members;
$$, 'the public cannot read a squad list at all');

select pg_temp.refused($$
  insert into teams (competition_id, name)
  select (select id from competitions where name_en = 'Cricket'), 'Walk-in';
$$, 'a stranger cannot register a team');

rollback;
