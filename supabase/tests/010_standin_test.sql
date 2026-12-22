-- =====================================================================
-- Stand-in organisers — a permission change, checked like one.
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


insert into profiles (id, phone, full_name, role, is_active) values
  ('77710000-0000-4000-8000-000000000001', '9100000001', 'Cricket organiser', 'organiser', true),
  ('77710000-0000-4000-8000-000000000002', '9100000002', 'The stand-in',      'organiser', true),
  ('77710000-0000-4000-8000-000000000003', '9100000003', 'Another organiser', 'organiser', true),
  ('77710000-0000-4000-8000-000000000004', '9100000004', 'A switched-off one','organiser', false);

-- A judge needs a team, by the shape constraint on profiles.
insert into judge_teams (id, event_id, name)
select '77720000-0000-4000-8000-000000000001',
       (select id from events where is_active limit 1), 'Test judge team';

insert into profiles (id, phone, full_name, role, is_active, judge_team_id) values
  ('77710000-0000-4000-8000-000000000005', '9100000005', 'A judge', 'judge', true,
   '77720000-0000-4000-8000-000000000001');

update competitions set organiser_id = '77710000-0000-4000-8000-000000000001'
 where name_en = 'Cricket';


-- ===== before any stand-in: the stand-in can do nothing =====
select pg_temp.as_user('77710000-0000-4000-8000-000000000002');
set local role authenticated;

select pg_temp.refused($$
  insert into teams (competition_id, name)
  select (select id from competitions where name_en = 'Cricket'), 'Test Before';
$$, 'before being named, a stand-in cannot register a team');


-- ===== the organiser names a stand-in =====
select pg_temp.as_user('77710000-0000-4000-8000-000000000001');

select pg_temp.allowed($$
  insert into competition_helpers (competition_id, profile_id, added_by)
  select (select id from competitions where name_en = 'Cricket'),
         '77710000-0000-4000-8000-000000000002',
         '77710000-0000-4000-8000-000000000001';
$$, 'the organiser names a stand-in for their own competition');

select pg_temp.refused($$
  insert into competition_helpers (competition_id, profile_id)
  select (select id from competitions where name_en = 'Volleyball'),
         '77710000-0000-4000-8000-000000000002';
$$, 'but not for somebody else''s competition');

select pg_temp.refused($$
  insert into competition_helpers (competition_id, profile_id)
  select (select id from competitions where name_en = 'Cricket'),
         '77710000-0000-4000-8000-000000000004';
$$, 'a switched-off account cannot be made a stand-in');

select pg_temp.refused($$
  insert into competition_helpers (competition_id, profile_id)
  select (select id from competitions where name_en = 'Cricket'),
         '77710000-0000-4000-8000-000000000005';
$$, 'a judge cannot be made a stand-in for a competition');


-- ===== now the stand-in can run the game =====
select pg_temp.as_user('77710000-0000-4000-8000-000000000002');

select pg_temp.allowed($$
  insert into teams (id, competition_id, name, captain_name)
  select 'cccc0000-0000-4000-8000-000000000001',
         (select id from competitions where name_en = 'Cricket'), 'Test Standin XI', 'Test Raja';
$$, 'the stand-in registers a team');

select pg_temp.allowed($$
  insert into team_members (team_id, plain_name)
  values ('cccc0000-0000-4000-8000-000000000001', 'Test Player One');
$$, 'the stand-in adds a player');

-- A team competition must be won by a team, not by a typed name, so the
-- winner is the team the stand-in registered a moment ago.
select pg_temp.allowed($$
  insert into results (competition_id, position, team_id, status, recorded_by)
  select (select id from competitions where name_en = 'Cricket'), 1,
         'cccc0000-0000-4000-8000-000000000001',
         'pending_approval', '77710000-0000-4000-8000-000000000002';
$$, 'the stand-in records the winner — the thing they are there for');

select pg_temp.refused($$
  insert into teams (competition_id, name)
  select (select id from competitions where name_en = 'Volleyball'), 'Test Elsewhere';
$$, 'and still nothing outside that one competition');


-- ===== a stand-in cannot spread the hand-over =====
select pg_temp.refused($$
  insert into competition_helpers (competition_id, profile_id)
  select (select id from competitions where name_en = 'Cricket'),
         '77710000-0000-4000-8000-000000000003';
$$, 'a stand-in cannot name further stand-ins');

select pg_temp.refused($$
  update competitions set organiser_id = '77710000-0000-4000-8000-000000000002'
   where name_en = 'Cricket';
$$, 'a stand-in cannot take the competition over outright');

select pg_temp.refused($$
  delete from competition_helpers
   where profile_id = '77710000-0000-4000-8000-000000000002';
$$, 'a stand-in cannot even remove themselves — that is the organiser''s call');


-- ===== the organiser is still the organiser =====
select pg_temp.as_user('77710000-0000-4000-8000-000000000001');

select pg_temp.allowed($$
  insert into teams (competition_id, name)
  select (select id from competitions where name_en = 'Cricket'), 'Test Organiser Still';
$$, 'the organiser has not lost their own competition');

-- Read as the owner: the audit log is admin-only by policy, which is
-- itself the point, so an organiser checking it would see nothing.
set local role postgres;
select pg_temp.check('the hand-over is in the audit log, with who did it',
  (select count(*)::text from audit_log
    where entity = 'competition_helpers'
      and action = 'insert'
      and actor_id = '77710000-0000-4000-8000-000000000001'),
  '1');
set local role authenticated;

select pg_temp.allowed($$
  delete from competition_helpers
   where profile_id = '77710000-0000-4000-8000-000000000002';
$$, 'the organiser takes the competition back');

select pg_temp.as_user('77710000-0000-4000-8000-000000000002');
select pg_temp.refused($$
  insert into teams (competition_id, name)
  select (select id from competitions where name_en = 'Cricket'), 'Test After';
$$, 'and the stand-in can do nothing again');

rollback;
