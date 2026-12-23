-- =====================================================================
-- D57, D58 check — the standings become the prize list.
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
begin
  execute stmt;
  return 'FAIL — ' || label || ' (it was accepted)';
exception when others then return 'PASS — ' || label;
end $$;


insert into profiles (id, phone, full_name, role) values
  ('88880000-0000-4000-8000-000000000001', '9300000001', 'The admin',    'admin'),
  ('88880000-0000-4000-8000-000000000002', '9300000002', 'An organiser', 'organiser');

-- Six houses, marked by every judge team, with clearly different averages.
insert into houses (id, event_id, owner_name, house_no, street)
select ('dddd0000-0000-4000-8000-00000000000' || n)::uuid,
       (select id from events where is_active limit 1),
       'Test house ' || n, 'T' || n, 'Test street'
from generate_series(1, 6) as n;

insert into rangoli_scores (house_id, judge_team_id, mark)
select ('dddd0000-0000-4000-8000-00000000000' || n)::uuid,
       jt.id,
       100 - (n * 7)                        -- house 1 best, house 6 worst
from generate_series(1, 6) as n, judge_teams jt
where jt.event_id = (select id from events where is_active limit 1);

update judge_teams set submitted_at = now()
 where event_id = (select id from events where is_active limit 1);

-- Top three take prizes; the other three take the small gift.
update competitions set max_prize_places = 3, big_prize_places = 3
 where event_id = (select id from events where is_active limit 1) and type = 'judged';


-- ===== the ceiling is no longer ten (D57) =====
update competitions set max_prize_places = 50
 where event_id = (select id from events where is_active limit 1) and type = 'judged';

select pg_temp.check('a competition can give fifty places',
  (select max_prize_places::text from competitions
    where event_id = (select id from events where is_active limit 1) and type = 'judged'),
  '50');

select pg_temp.refused(
  $$ update competitions set max_prize_places = 201
      where event_id = (select id from events where is_active limit 1) and type = 'judged' $$,
  'but not two hundred and one');

update competitions set max_prize_places = 3, big_prize_places = 3
 where event_id = (select id from events where is_active limit 1) and type = 'judged';


-- ===== an organiser cannot publish the rangoli result =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"88880000-0000-4000-8000-000000000002","role":"authenticated"}';

select pg_temp.refused(
  $$ select * from rangoli_publish((select id from events where is_active limit 1)) $$,
  'an organiser cannot send the rangoli result to the queue');

select pg_temp.refused(
  $$ select * from rangoli_gift_list((select id from events where is_active limit 1)) $$,
  'an organiser cannot read the gift list');

reset role;


-- ===== the admin can =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"88880000-0000-4000-8000-000000000001","role":"authenticated"}';

select pg_temp.check('three houses are sent to the queue',
  (select written::text from rangoli_publish((select id from events where is_active limit 1))),
  '3');

select pg_temp.check('they are waiting for approval, not public (D12)',
  (select count(*)::text from results r
     join competitions c on c.id = r.competition_id
    where c.type = 'judged' and r.status = 'pending_approval'),
  '3');

select pg_temp.check('none of them is public yet',
  (select count(*)::text from results r
     join competitions c on c.id = r.competition_id
    where c.type = 'judged' and r.status = 'published'),
  '0');

select pg_temp.check('the best average is first',
  (select h.owner_name from results r
     join competitions c on c.id = r.competition_id
     join houses h on h.id = r.house_id
    where c.type = 'judged' and r.position = 1),
  'Test house 1');

select pg_temp.check('the gift list is the three houses below the prizes',
  (select count(*)::text from rangoli_gift_list((select id from events where is_active limit 1))),
  '3');

select pg_temp.check('the fourth-placed house is the first on the gift list',
  (select owner_name from rangoli_gift_list((select id from events where is_active limit 1)) limit 1),
  'Test house 4');

-- Running it twice must not double the queue.
select pg_temp.check('sending it again replaces what was waiting',
  (select written::text from rangoli_publish((select id from events where is_active limit 1))),
  '3');

select pg_temp.check('still three rows, not six',
  (select count(*)::text from results r
     join competitions c on c.id = r.competition_id
    where c.type = 'judged'),
  '3');

reset role;


-- ===== a house whose place is already published is left alone =====
update results set status = 'published',
       approved_by = '88880000-0000-4000-8000-000000000001', approved_at = now()
 where position = 1
   and competition_id = (select id from competitions
                          where event_id = (select id from events where is_active limit 1)
                            and type = 'judged');

set local role authenticated;
set local request.jwt.claims = '{"sub":"88880000-0000-4000-8000-000000000001","role":"authenticated"}';

select pg_temp.check('an approved winner is not re-queued',
  (select written::text from rangoli_publish((select id from events where is_active limit 1))),
  '2');

select pg_temp.check('the published first place survived',
  (select count(*)::text from results r
     join competitions c on c.id = r.competition_id
    where c.type = 'judged' and r.status = 'published'),
  '1');

reset role;


-- ===== half-judged means no result at all =====
update judge_teams set submitted_at = null
 where event_id = (select id from events where is_active limit 1)
   and id = (select id from judge_teams
              where event_id = (select id from events where is_active limit 1) limit 1);

set local role authenticated;
set local request.jwt.claims = '{"sub":"88880000-0000-4000-8000-000000000001","role":"authenticated"}';

select pg_temp.refused(
  $$ select * from rangoli_publish((select id from events where is_active limit 1)) $$,
  'nothing is published while a judge team is still out (D2)');

reset role;

rollback;
