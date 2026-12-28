-- =====================================================================
-- D105 check - how far down the list goes public.
--
-- Publishing used to be all or nothing. The admin now says, at the
-- press, whether the whole ranking goes up or only the first so many
-- places. These rows prove the cut-off is kept, that the rest can still
-- go up afterwards, and that nothing already public is disturbed.
--
-- Every row must say PASS. Rolls itself back.
-- =====================================================================

begin;

alter table profiles drop constraint if exists profiles_id_fkey;

insert into profiles (id, phone, full_name, role) values
  ('99991111-0000-4000-8000-000000000001', '9911000001', 'The admin', 'admin');

create function pg_temp.check(label text, got bigint, want bigint) returns text language sql as $$
  select case when got = want then 'PASS - ' else 'FAIL (saw ' || got || ', expected ' || want || ') - ' end || label
$$;

create function pg_temp.refused(stmt text, label text) returns text language plpgsql as $$
begin
  execute stmt;
  return 'FAIL - ' || label || ' (it went through)';
exception when others then
  return 'PASS - ' || label;
end $$;

-- Stand in as that admin for everything below.
set local role authenticated;
set local request.jwt.claims = '{"sub":"99991111-0000-4000-8000-000000000001","role":"authenticated"}';

-- A scratch event of its own, so nothing here touches the real one.
set local role postgres;
insert into events (id, year, name, start_date, end_date, is_active)
values ('ee991111-0000-4000-8000-000000000001', 2099, 'Scratch',
        date '2099-01-15', date '2099-01-16', false);

insert into competitions (id, event_id, category_id, name_ta, name_en, type, max_prize_places, big_prize_places)
values ('cc991111-0000-4000-8000-000000000001', 'ee991111-0000-4000-8000-000000000001',
        'ca000000-0000-4000-8000-000000000001', 'கோலம்', 'Scratch rangoli', 'judged', 3, 3);

insert into judge_teams (id, event_id, name) values
  ('11991111-0000-4000-8000-000000000001', 'ee991111-0000-4000-8000-000000000001', 'A'),
  ('11991111-0000-4000-8000-000000000002', 'ee991111-0000-4000-8000-000000000001', 'B');

insert into houses (id, event_id, owner_name, house_no) values
  ('44991111-0000-4000-8000-000000000001', 'ee991111-0000-4000-8000-000000000001', 'One',   'S1'),
  ('44991111-0000-4000-8000-000000000002', 'ee991111-0000-4000-8000-000000000001', 'Two',   'S2'),
  ('44991111-0000-4000-8000-000000000003', 'ee991111-0000-4000-8000-000000000001', 'Three', 'S3'),
  ('44991111-0000-4000-8000-000000000004', 'ee991111-0000-4000-8000-000000000001', 'Four',  'S4'),
  ('44991111-0000-4000-8000-000000000005', 'ee991111-0000-4000-8000-000000000001', 'Five',  'S5');

insert into rangoli_scores (house_id, judge_team_id, mark)
select h.id, t.id,
       case h.house_no when 'S1' then 95 when 'S2' then 90 when 'S3' then 85
                       when 'S4' then 80 else 75 end
  from houses h, judge_teams t
 where h.event_id = 'ee991111-0000-4000-8000-000000000001'
   and t.event_id = 'ee991111-0000-4000-8000-000000000001';

-- Both teams finish, which is what opens the averages.
update judge_teams set submitted_at = now()
 where event_id = 'ee991111-0000-4000-8000-000000000001';

set local role authenticated;

-- ===== the whole ranking is there to publish =====
select pg_temp.check('five houses are ranked',
  (select count(*) from rangoli_standings('ee991111-0000-4000-8000-000000000001')), 5);


-- ===== a cut-off of two publishes two, not five =====
select pg_temp.check('publishing down to second place writes two rows',
  (select written from rangoli_publish('ee991111-0000-4000-8000-000000000001', 2))::bigint, 2);

select pg_temp.check('and only two names are public',
  (select count(*) from results
    where competition_id = 'cc991111-0000-4000-8000-000000000001'
      and status = 'published'), 2);

select pg_temp.check('they are first and second, nothing lower',
  (select count(*) from results
    where competition_id = 'cc991111-0000-4000-8000-000000000001'
      and position > 2), 0);


-- ===== the rest can still go up afterwards =====
select pg_temp.check('publishing the whole list adds the other three',
  (select written from rangoli_publish('ee991111-0000-4000-8000-000000000001', null))::bigint, 3);

select pg_temp.check('all five are public now',
  (select count(*) from results
    where competition_id = 'cc991111-0000-4000-8000-000000000001'
      and status = 'published'), 5);

select pg_temp.check('and the first two were not written twice',
  (select count(*) from results
    where competition_id = 'cc991111-0000-4000-8000-000000000001'
      and position = 1), 1);


-- ===== a second shorter publish changes nothing =====
select pg_temp.check('publishing down to one place again writes nothing',
  (select written from rangoli_publish('ee991111-0000-4000-8000-000000000001', 1))::bigint, 0);

select pg_temp.check('nobody was taken off the page',
  (select count(*) from results
    where competition_id = 'cc991111-0000-4000-8000-000000000001'
      and status = 'published'), 5);


-- ===== a cut-off below first place is refused =====
select pg_temp.refused($$
  select rangoli_publish('ee991111-0000-4000-8000-000000000001', 0)
$$, 'a cut-off of zero is refused');


rollback;
