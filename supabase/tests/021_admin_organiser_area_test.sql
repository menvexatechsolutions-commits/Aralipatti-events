-- =====================================================================
-- D96 check - the admin may work in the organiser area, and a stand-in
-- may finish what the screen let them start.
--
-- Two things are being proved here. First, that an admin standing on the
-- ground can write down the winners of a game that belongs to somebody
-- else, because on the day the organiser may be holding a rope. Second,
-- that a stand-in named by the admin can send a result and not merely
-- type one: the screen opened for them already, and the policies allowed
-- them, but the server action asked only whether the competition was
-- theirs and refused on Send.
--
-- Every row must say PASS. Rolls itself back.
-- =====================================================================

begin;

alter table profiles drop constraint profiles_id_fkey;

insert into profiles (id, phone, full_name, role) values
  ('66660000-0000-4000-8000-000000000001', '9600000001', 'Organiser A', 'organiser'),
  ('66660000-0000-4000-8000-000000000002', '9600000002', 'Organiser B', 'organiser'),
  ('66660000-0000-4000-8000-000000000003', '9600000003', 'Stand-in',    'organiser'),
  ('66660000-0000-4000-8000-000000000004', '9600000004', 'The admin',   'admin');

update competitions set organiser_id = '66660000-0000-4000-8000-000000000001'
 where id = 'c0000000-0000-4000-8000-000000000001';
update competitions set organiser_id = '66660000-0000-4000-8000-000000000002'
 where id = 'c0000000-0000-4000-8000-000000000002';

-- The admin names a stand-in on A's game, because A will be busy.
insert into competition_helpers (competition_id, profile_id, added_by)
values ('c0000000-0000-4000-8000-000000000001',
        '66660000-0000-4000-8000-000000000003',
        '66660000-0000-4000-8000-000000000004');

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


-- ===== the admin covers for an organiser who is busy =====
select pg_temp.as_user('66660000-0000-4000-8000-000000000004');
set local role authenticated;

select pg_temp.allowed($$
  insert into results (competition_id, position, free_text_name, status, recorded_by)
  values ('c0000000-0000-4000-8000-000000000001', 1, 'Kavitha', 'pending_approval',
          '66660000-0000-4000-8000-000000000004')
$$, 'the admin can record a winner for a competition that is not theirs');

select pg_temp.allowed($$
  insert into results (competition_id, position, free_text_name, status, recorded_by)
  values ('c0000000-0000-4000-8000-000000000002', 1, 'Selvam', 'pending_approval',
          '66660000-0000-4000-8000-000000000004')
$$, 'and for a second organisers competition as well');

select pg_temp.check(
  'what the admin recorded is written down under the admins own name',
  (select count(*) from results
    where recorded_by = '66660000-0000-4000-8000-000000000004'), 2);

select pg_temp.refused($$
  update results set status = 'published'
   where competition_id = 'c0000000-0000-4000-8000-000000000001'
$$, 'but the admin still cannot publish without approving it properly');

select pg_temp.allowed($$
  delete from results where competition_id = 'c0000000-0000-4000-8000-000000000002'
$$, 'and can take back what was sent in error');


-- ===== the stand-in finishes the job =====
reset role;
select pg_temp.as_user('66660000-0000-4000-8000-000000000003');
set local role authenticated;

select pg_temp.allowed($$
  insert into results (competition_id, position, free_text_name, status, recorded_by)
  values ('c0000000-0000-4000-8000-000000000001', 2, 'Pandiyan', 'pending_approval',
          '66660000-0000-4000-8000-000000000003')
$$, 'a stand-in can record a winner on the game they stand in for');

select pg_temp.refused($$
  insert into results (competition_id, position, free_text_name, status, recorded_by)
  values ('c0000000-0000-4000-8000-000000000002', 3, 'Nobody', 'pending_approval',
          '66660000-0000-4000-8000-000000000003')
$$, 'but not on a game they were never named on');

select pg_temp.check(
  'the stand-in can read the list they are part of',
  (select count(*) from results
    where competition_id = 'c0000000-0000-4000-8000-000000000001'), 2);


-- ===== a plain organiser is unchanged =====
reset role;
select pg_temp.as_user('66660000-0000-4000-8000-000000000002');
set local role authenticated;

select pg_temp.refused($$
  insert into results (competition_id, position, free_text_name, status, recorded_by)
  values ('c0000000-0000-4000-8000-000000000001', 3, 'Intruder', 'pending_approval',
          '66660000-0000-4000-8000-000000000002')
$$, 'organiser B still cannot record on organiser As game');

select pg_temp.check(
  'and cannot see what was recorded there either',
  (select count(*) from results
    where competition_id = 'c0000000-0000-4000-8000-000000000001'), 0);

reset role;
rollback;
