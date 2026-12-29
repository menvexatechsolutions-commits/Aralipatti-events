-- =====================================================================
-- D108 check - a mark, once given, is given.
--
-- A judge team could change its own mark until it pressed Finish. That
-- made a mark a working figure rather than a record of what was seen
-- at the gate. It is written once now; putting one right is the
-- admin's, it needs a reason, and it is written down.
--
-- Every row must say PASS. Rolls itself back.
-- =====================================================================

begin;

alter table profiles drop constraint if exists profiles_id_fkey;

insert into profiles (id, phone, full_name, role, judge_team_id) values
  ('99993333-0000-4000-8000-00000000000a', '9933000001', 'The admin', 'admin', null);

create function pg_temp.check(label text, got bigint, want bigint) returns text language sql as $$
  select case when got = want then 'PASS - ' else 'FAIL (saw ' || coalesce(got::text,'nothing') || ', expected ' || want || ') - ' end || label
$$;

create function pg_temp.refused(stmt text, label text) returns text language plpgsql as $$
begin
  execute stmt;
  return 'FAIL - ' || label || ' (it went through)';
exception when others then
  return 'PASS - ' || label;
end $$;

create function pg_temp.allowed(stmt text, label text) returns text language plpgsql as $$
begin
  execute stmt;
  return 'PASS - ' || label;
exception when others then
  return 'FAIL - ' || label || ' (' || sqlerrm || ')';
end $$;

create function pg_temp.changed_nothing(stmt text, label text) returns text language plpgsql as $$
declare n bigint;
begin
  execute stmt;
  get diagnostics n = row_count;
  if n = 0 then return 'PASS - ' || label; end if;
  return 'FAIL - ' || label || ' (' || n || ' row(s) changed)';
exception when others then
  return 'PASS - ' || label;
end $$;

-- A scratch event of its own.
insert into events (id, year, name, start_date, end_date, is_active)
values ('ee993333-0000-4000-8000-000000000001', 2097, 'Scratch',
        date '2097-01-15', date '2097-01-16', false);

insert into competitions (id, event_id, category_id, name_ta, name_en, type,
                          max_prize_places, big_prize_places, mark_out_of)
values ('cc993333-0000-4000-8000-000000000001', 'ee993333-0000-4000-8000-000000000001',
        'ca000000-0000-4000-8000-000000000001', 'கோலம்', 'Scratch rangoli', 'judged', 3, 3, 10);

insert into judge_teams (id, event_id, name) values
  ('11993333-0000-4000-8000-000000000001', 'ee993333-0000-4000-8000-000000000001', 'A'),
  ('11993333-0000-4000-8000-000000000002', 'ee993333-0000-4000-8000-000000000001', 'B');

insert into profiles (id, phone, full_name, role, judge_team_id) values
  ('99993333-0000-4000-8000-00000000000b', '9933000002', 'Judge on A', 'judge',
   '11993333-0000-4000-8000-000000000001');

insert into houses (id, event_id, owner_name, house_no) values
  ('44993333-0000-4000-8000-000000000001', 'ee993333-0000-4000-8000-000000000001', 'One', 'F1');


-- ===== the judge gives a mark =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"99993333-0000-4000-8000-00000000000b","role":"authenticated"}';

select pg_temp.allowed($$
  insert into rangoli_scores (house_id, judge_team_id, mark)
  values ('44993333-0000-4000-8000-000000000001',
          '11993333-0000-4000-8000-000000000001', 7)
$$, 'a judge team records its mark');


-- ===== and cannot change it afterwards =====
select pg_temp.changed_nothing($$
  update rangoli_scores set mark = 9
   where house_id = '44993333-0000-4000-8000-000000000001'
     and judge_team_id = '11993333-0000-4000-8000-000000000001'
$$, 'the same team cannot change the mark it gave');

set local role postgres;
select pg_temp.check('the mark is still what was given',
  (select mark from rangoli_scores
    where house_id = '44993333-0000-4000-8000-000000000001'), 7);


-- ===== nor can a judge delete it and start again =====
set local role authenticated;
select pg_temp.changed_nothing($$
  delete from rangoli_scores
   where house_id = '44993333-0000-4000-8000-000000000001'
     and judge_team_id = '11993333-0000-4000-8000-000000000001'
$$, 'nor can the team remove it and mark again');


-- ===== a judge cannot call the admin's correction either =====
select pg_temp.refused($$
  select rangoli_fix_mark('44993333-0000-4000-8000-000000000001',
                          '11993333-0000-4000-8000-000000000001', 9, 'I meant nine')
$$, 'a judge cannot call the correction function');


-- ===== the admin can, with a reason =====
set local request.jwt.claims = '{"sub":"99993333-0000-4000-8000-00000000000a","role":"authenticated"}';

select pg_temp.refused($$
  select rangoli_fix_mark('44993333-0000-4000-8000-000000000001',
                          '11993333-0000-4000-8000-000000000001', 9, '  ')
$$, 'the admin cannot change one without saying why');

select pg_temp.refused($$
  select rangoli_fix_mark('44993333-0000-4000-8000-000000000001',
                          '11993333-0000-4000-8000-000000000001', 70, 'out of ten')
$$, 'and cannot put a mark above the scale');

select pg_temp.refused($$
  select rangoli_fix_mark('44993333-0000-4000-8000-000000000001',
                          '11993333-0000-4000-8000-000000000002', 9, 'wrong team')
$$, 'and cannot change a mark a team never gave');

select pg_temp.check('the admin changes it, and is told what it was',
  (select old_mark from rangoli_fix_mark(
     '44993333-0000-4000-8000-000000000001',
     '11993333-0000-4000-8000-000000000001', 9, 'Team A rang: meant nine'))::bigint, 7);

set local role postgres;
select pg_temp.check('the mark is nine now',
  (select mark from rangoli_scores
    where house_id = '44993333-0000-4000-8000-000000000001'), 9);

select pg_temp.check('and the change is in the audit trail',
  (select count(*) from audit_log
    where action = 'rangoli_mark_changed'
      and reason = 'Team A rang: meant nine'
      and (before->>'mark')::int = 7
      and (after->>'mark')::int = 9), 1);


-- ===== the same mark twice is not a change =====
set local role authenticated;
select pg_temp.refused($$
  select rangoli_fix_mark('44993333-0000-4000-8000-000000000001',
                          '11993333-0000-4000-8000-000000000001', 9, 'again')
$$, 'setting it to what it already is, is refused');


-- ===== a judge still sees only their own team's marks =====
set local request.jwt.claims = '{"sub":"99993333-0000-4000-8000-00000000000b","role":"authenticated"}';
select pg_temp.check('a judge reads their own team row',
  (select count(*) from rangoli_scores), 1);

select pg_temp.refused($$
  select rangoli_team_houses('11993333-0000-4000-8000-000000000002')
$$, 'and cannot list what another team has marked');


rollback;
