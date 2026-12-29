-- =====================================================================
-- D57, D58 check — the standings become the prize list.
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

-- Start from a known board. The live database now has real judge teams
-- that have submitted and a house with real marks on it, and a test that
-- reads "the fourth-placed house" has to know which houses exist. All of
-- this is inside the transaction and rolled back, so nothing real moves.
--
-- Un-submitting first matters: a submitted team's marks are final, and
-- the trigger that enforces that would refuse the seed below.
update judge_teams set submitted_at = null
 where event_id = (select id from events where is_active limit 1);

delete from rangoli_scores
 where house_id in (select id from houses
                     where event_id = (select id from events where is_active limit 1));

-- A published result cannot be deleted, and by now some are published
-- for real. The guard is switched off for the length of this doomed
-- transaction only, and switched back on immediately.
alter table results disable trigger results_protect_published;

delete from results
 where competition_id in (select id from competitions
                           where event_id = (select id from events where is_active limit 1));

alter table results enable trigger results_protect_published;

delete from houses where event_id = (select id from events where is_active limit 1);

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

-- D75: the press writes the whole ranking, not the prize places. All
-- six houses were marked, so all six go out, with the cut line drawn on
-- the page rather than in the data.
select pg_temp.check('every marked house is published in one press (D69, D75)',
  (select written::text from rangoli_publish((select id from events where is_active limit 1))),
  '6');

select pg_temp.check('and they are public, not waiting for a second press',
  (select count(*)::text from results r
     join competitions c on c.id = r.competition_id
    where c.type = 'judged' and r.status = 'published'),
  '6');

select pg_temp.check('nothing is left sitting in the approval queue',
  (select count(*)::text from results r
     join competitions c on c.id = r.competition_id
    where c.type = 'judged' and r.status = 'pending_approval'),
  '0');

select pg_temp.check('the admin who pressed it is on every row (D5)',
  (select count(*)::text from results r
     join competitions c on c.id = r.competition_id
    where c.type = 'judged'
      and r.approved_by = '88880000-0000-4000-8000-000000000001'
      and r.approved_at is not null),
  '6');

select pg_temp.check('every published place carries its average (D77)',
  (select count(*)::text from results r
     join competitions c on c.id = r.competition_id
    where c.type = 'judged' and r.score is not null),
  '6');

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

-- Pressing it twice must not double anything, and must not disturb what
-- is already public.
select pg_temp.check('pressing it again writes nothing new',
  (select written::text from rangoli_publish((select id from events where is_active limit 1))),
  '0');

select pg_temp.check('still six rows, not twelve',
  (select count(*)::text from results r
     join competitions c on c.id = r.competition_id
    where c.type = 'judged'),
  '6');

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
