-- =====================================================================
-- D110 check - the lowest mark is one.
--
-- The judges never give nought for a poor kolam; a poor kolam gets a
-- low mark and the house stays in the competition. So a nought in the
-- box is always a slip, and since D108 a mark is final the moment it
-- is saved. It is refused: in the box, in the server action, in the
-- constraint, and in the admin's correction.
--
-- A bare doorstep is houses.status = 'did_not_enter' (D22), which is a
-- different thing entirely, and this proves the difference.
--
-- Every row must say PASS. Rolls itself back.
-- =====================================================================

begin;

alter table profiles drop constraint if exists profiles_id_fkey;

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

insert into profiles (id, phone, full_name, role, judge_team_id) values
  ('99994444-0000-4000-8000-00000000000a', '9944000001', 'The admin', 'admin', null);

insert into events (id, year, name, start_date, end_date, is_active)
values ('ee994444-0000-4000-8000-000000000001', 2098, 'Scratch',
        date '2098-01-15', date '2098-01-16', false);

insert into competitions (id, event_id, category_id, name_ta, name_en, type,
                          max_prize_places, big_prize_places, mark_out_of)
values ('cc994444-0000-4000-8000-000000000001', 'ee994444-0000-4000-8000-000000000001',
        'ca000000-0000-4000-8000-000000000001', 'கோலம்', 'Scratch rangoli', 'judged', 1, 1, 10);

insert into judge_teams (id, event_id, name) values
  ('11994444-0000-4000-8000-000000000001', 'ee994444-0000-4000-8000-000000000001', 'A'),
  ('11994444-0000-4000-8000-000000000002', 'ee994444-0000-4000-8000-000000000001', 'B');

insert into profiles (id, phone, full_name, role, judge_team_id) values
  ('99994444-0000-4000-8000-00000000000b', '9944000002', 'Judge on A', 'judge',
   '11994444-0000-4000-8000-000000000001');

insert into houses (id, event_id, owner_name, house_no, status) values
  ('44994444-0000-4000-8000-000000000001', 'ee994444-0000-4000-8000-000000000001', 'Good kolam',    'G1', 'not_marked'),
  ('44994444-0000-4000-8000-000000000002', 'ee994444-0000-4000-8000-000000000001', 'Poor kolam',    'G2', 'not_marked'),
  ('44994444-0000-4000-8000-000000000003', 'ee994444-0000-4000-8000-000000000001', 'Bare doorstep', 'G3', 'did_not_enter');


-- ===== nought is not a mark =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"99994444-0000-4000-8000-00000000000b","role":"authenticated"}';

select pg_temp.refused($$
  insert into rangoli_scores (house_id, judge_team_id, mark)
  values ('44994444-0000-4000-8000-000000000002',
          '11994444-0000-4000-8000-000000000001', 0)
$$, 'a judge team cannot give nought');

select pg_temp.allowed($$
  insert into rangoli_scores (house_id, judge_team_id, mark)
  values ('44994444-0000-4000-8000-000000000002',
          '11994444-0000-4000-8000-000000000001', 1)
$$, 'but one goes through: a poor kolam is still a kolam');


-- ===== the rest of the marking, so the lists can be read =====
select pg_temp.allowed($$
  insert into rangoli_scores (house_id, judge_team_id, mark)
  values ('44994444-0000-4000-8000-000000000001',
          '11994444-0000-4000-8000-000000000001', 9)
$$, 'and a good kolam gets nine');

set local role postgres;
insert into rangoli_scores (house_id, judge_team_id, mark) values
  ('44994444-0000-4000-8000-000000000001', '11994444-0000-4000-8000-000000000002', 9),
  ('44994444-0000-4000-8000-000000000002', '11994444-0000-4000-8000-000000000002', 1);

update judge_teams set submitted_at = now()
 where event_id = 'ee994444-0000-4000-8000-000000000001';


-- ===== a poor kolam is on the list; a bare doorstep is not =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"99994444-0000-4000-8000-00000000000a","role":"authenticated"}';

select pg_temp.check('three houses, but only two are in the competition',
  (select count(*) from rangoli_standings('ee994444-0000-4000-8000-000000000001')), 2);

select pg_temp.check('the poor kolam is placed second, not left out',
  (select place from rangoli_standings('ee994444-0000-4000-8000-000000000001')
    where owner_name = 'Poor kolam'), 2);

select pg_temp.check('the bare doorstep is on no list at all',
  (select count(*) from rangoli_standings('ee994444-0000-4000-8000-000000000001')
    where owner_name = 'Bare doorstep'), 0);

select pg_temp.check('the poor kolam earns the small gift',
  (select count(*) from rangoli_gift_list('ee994444-0000-4000-8000-000000000001')
    where owner_name = 'Poor kolam'), 1);

select pg_temp.check('the bare doorstep earns nothing',
  (select count(*) from rangoli_gift_list('ee994444-0000-4000-8000-000000000001')
    where owner_name = 'Bare doorstep'), 0);


-- ===== the admin cannot correct a mark down to nought either =====
select pg_temp.refused($$
  select rangoli_fix_mark('44994444-0000-4000-8000-000000000002',
                          '11994444-0000-4000-8000-000000000001', 0,
                          'thought it was worth nothing')
$$, 'the admin cannot put a mark down to nought');

select pg_temp.allowed($$
  select rangoli_fix_mark('44994444-0000-4000-8000-000000000002',
                          '11994444-0000-4000-8000-000000000001', 2,
                          'read the sheet again')
$$, 'but the admin can correct it to two, with a reason');

set local role postgres;
select pg_temp.check('and the correction landed',
  (select mark from rangoli_scores
    where house_id = '44994444-0000-4000-8000-000000000002'
      and judge_team_id = '11994444-0000-4000-8000-000000000001'), 2);


-- ===== and the lifted lock is not a way in =====
-- The flag is transaction-local and anybody can set it. That must not
-- matter: row-level security refuses a judge's update long before the
-- trigger is reached, and the trigger itself wants an admin. (D111)
set local role authenticated;
set local request.jwt.claims = '{"sub":"99994444-0000-4000-8000-00000000000b","role":"authenticated"}';

select pg_temp.check('a judge setting the flag still changes nothing',
  (with tried as (
     select set_config('app.admin_fixing_mark', 'yes', true)
   )
   select count(*) from rangoli_scores
    where house_id = '44994444-0000-4000-8000-000000000001'
      and judge_team_id = '11994444-0000-4000-8000-000000000001'
      and mark <> 9), 0);

-- Row-level security refuses this without raising: it simply changes
-- nothing. So count the rows rather than wait for an error.
select pg_temp.changed_nothing($$
  update rangoli_scores set mark = 10
   where house_id = '44994444-0000-4000-8000-000000000001'
     and judge_team_id = '11994444-0000-4000-8000-000000000001'
$$, 'a judge cannot reach past the lock with the flag set');

set local role postgres;
select pg_temp.check('the good kolam still has the nine it was given',
  (select mark from rangoli_scores
    where house_id = '44994444-0000-4000-8000-000000000001'
      and judge_team_id = '11994444-0000-4000-8000-000000000001'), 9);

rollback;
