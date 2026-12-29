-- =====================================================================
-- D84 check — the admin settles a tie, three ways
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
alter table profiles drop constraint profiles_judge_team_shape;

create function pg_temp.check(label text, got text, want text) returns text language sql as $$
  select case when got is not distinct from want
              then 'PASS — ' else 'FAIL (saw ' || coalesce(got,'null')
                   || ', expected ' || coalesce(want,'null') || ') — ' end || label
$$;

create function pg_temp.refused(stmt text, label text) returns text language plpgsql as $$
begin execute stmt; return 'FAIL — ' || label || ' (it went through)';
exception when others then return 'PASS — ' || label; end $$;

create temp table ev as select id from events where is_active limit 1;
grant select on ev to public;

update judge_teams set submitted_at = null where event_id = (select id from ev);
update profiles set judge_team_id = null where judge_team_id is not null;
delete from rangoli_scores where house_id in (select id from houses where event_id = (select id from ev));
alter table results disable trigger results_protect_published;
delete from results where house_id in (select id from houses where event_id = (select id from ev));
alter table results enable trigger results_protect_published;
delete from houses where event_id = (select id from ev);
delete from judge_teams where event_id = (select id from ev);

insert into profiles (id, phone, full_name, role) values
  ('22220000-0000-4000-8000-00000000000a', '9900000001', 'Tie admin', 'admin'),
  ('22220000-0000-4000-8000-00000000000b', '9900000002', 'Tie organiser', 'organiser');

insert into judge_teams (id, event_id, name, submitted_at) values
  ('22220000-0000-4000-8000-0000000000aa', (select id from ev), 'Tie team A', now()),
  ('22220000-0000-4000-8000-0000000000bb', (select id from ev), 'Tie team B', now());

-- Three houses: two level on 90, one on 80.
insert into houses (id, event_id, owner_name, status) values
  ('22220000-0000-4000-8000-000000000101', (select id from ev), 'Anbu',   'entered'),
  ('22220000-0000-4000-8000-000000000102', (select id from ev), 'Bharathi','entered'),
  ('22220000-0000-4000-8000-000000000103', (select id from ev), 'Chitra', 'entered');

alter table rangoli_scores disable trigger rangoli_scores_locked;
insert into rangoli_scores (house_id, judge_team_id, mark) values
  ('22220000-0000-4000-8000-000000000101', '22220000-0000-4000-8000-0000000000aa', 90),
  ('22220000-0000-4000-8000-000000000101', '22220000-0000-4000-8000-0000000000bb', 90),
  ('22220000-0000-4000-8000-000000000102', '22220000-0000-4000-8000-0000000000aa', 90),
  ('22220000-0000-4000-8000-000000000102', '22220000-0000-4000-8000-0000000000bb', 90),
  ('22220000-0000-4000-8000-000000000103', '22220000-0000-4000-8000-0000000000aa', 80),
  ('22220000-0000-4000-8000-000000000103', '22220000-0000-4000-8000-0000000000bb', 80);
alter table rangoli_scores enable trigger rangoli_scores_locked;

set local role authenticated;
set local request.jwt.claims = '{"sub":"22220000-0000-4000-8000-00000000000a","role":"authenticated"}';


-- ===== share it: the house below is 3rd =====
select pg_temp.check('the numbering starts as skip',
  (select rangoli_set_tie_numbering('skip')::text), 'true');

select pg_temp.check('both level houses are 1st',
  (select string_agg(place::text, ',' order by owner_name)
     from rangoli_standings((select id from ev))
    where owner_name in ('Anbu', 'Bharathi')), '1,1');

select pg_temp.check('and the one below them is 3rd',
  (select place::text from rangoli_standings((select id from ev))
    where owner_name = 'Chitra'), '3');


-- ===== share it: the house below is 2nd =====
select pg_temp.check('the admin switches the numbering',
  (select rangoli_set_tie_numbering('dense')::text), 'true');

select pg_temp.check('the level houses are still both 1st',
  (select string_agg(place::text, ',' order by owner_name)
     from rangoli_standings((select id from ev))
    where owner_name in ('Anbu', 'Bharathi')), '1,1');

select pg_temp.check('but the one below them is 2nd now',
  (select place::text from rangoli_standings((select id from ev))
    where owner_name = 'Chitra'), '2');

select pg_temp.refused(
  $$ select rangoli_set_tie_numbering('whatever') $$,
  'nothing but skip or dense is accepted');


-- ===== split it: the admin says who is first =====
select pg_temp.check('the tie is offered for settling',
  (select count(*)::text from rangoli_tied_houses((select id from ev))), '2');

select pg_temp.check('Bharathi is placed first, Anbu second',
  (select rangoli_set_tiebreak(array[
     '22220000-0000-4000-8000-000000000102'::uuid,
     '22220000-0000-4000-8000-000000000101'::uuid])::text), '2');

select pg_temp.check('Bharathi is now 1st',
  (select place::text from rangoli_standings((select id from ev))
    where owner_name = 'Bharathi'), '1');

select pg_temp.check('Anbu is 2nd, though the average is the same',
  (select place::text from rangoli_standings((select id from ev))
    where owner_name = 'Anbu'), '2');

select pg_temp.check('and nobody shares a place any more',
  (select count(distinct place)::text from rangoli_standings((select id from ev))), '3');

select pg_temp.check('the averages were not touched',
  (select string_agg(average::text, ',' order by owner_name)
     from rangoli_standings((select id from ev))
    where owner_name in ('Anbu', 'Bharathi')), '90.00,90.00');

select pg_temp.check('settling it is on the record',
  (select count(*)::text from audit_log
    where entity = 'houses' and action = 'tiebreak'), '2');


-- ===== and it can be put back =====
select pg_temp.check('the admin puts them level again',
  (select rangoli_clear_tiebreak(array[
     '22220000-0000-4000-8000-000000000102'::uuid,
     '22220000-0000-4000-8000-000000000101'::uuid])::text), '2');

select pg_temp.check('both are 1st once more',
  (select string_agg(place::text, ',' order by owner_name)
     from rangoli_standings((select id from ev))
    where owner_name in ('Anbu', 'Bharathi')), '1,1');


-- ===== publishing carries whatever was decided =====
select pg_temp.check('split them again before publishing',
  (select rangoli_set_tiebreak(array[
     '22220000-0000-4000-8000-000000000101'::uuid,
     '22220000-0000-4000-8000-000000000102'::uuid])::text), '2');

select pg_temp.check('three places are published',
  (select written::text from rangoli_publish((select id from ev))), '3');

reset role;
select set_config('request.jwt.claims', '', true);

select pg_temp.check('and the published 1st is the one the admin chose',
  (select h.owner_name from results r
     join competitions c on c.id = r.competition_id
     join houses h on h.id = r.house_id
    where c.event_id = (select id from ev) and c.type = 'judged' and r.position = 1),
  'Anbu');

select pg_temp.check('with no two houses on the same place',
  (select count(distinct position)::text from results r
     join competitions c on c.id = r.competition_id
    where c.event_id = (select id from ev) and c.type = 'judged'), '3');


-- ===== an organiser settles nothing =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"22220000-0000-4000-8000-00000000000b","role":"authenticated"}';

select pg_temp.refused(
  $$ select rangoli_set_tiebreak(array['22220000-0000-4000-8000-000000000101'::uuid]) $$,
  'an organiser cannot settle a tie');

select pg_temp.refused(
  $$ select rangoli_set_tie_numbering('dense') $$,
  'nor change the numbering');

reset role;

rollback;
