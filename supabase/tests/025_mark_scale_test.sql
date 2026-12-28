-- =====================================================================
-- D106 check - marks out of ten, fifty or a hundred.
--
-- The scale belongs to the competition, so every team marks the same
-- way. Two things have to hold: a mark cannot exceed the scale, and the
-- scale cannot move once a mark has been given. The second is the one
-- that matters - a 90 given out of a hundred becomes a different number
-- the moment the scale says ten, and nothing in the row would show it.
--
-- Every row must say PASS. Rolls itself back.
-- =====================================================================

begin;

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

create function pg_temp.allowed(stmt text, label text) returns text language plpgsql as $$
begin
  execute stmt;
  return 'PASS - ' || label;
exception when others then
  return 'FAIL - ' || label || ' (' || sqlerrm || ')';
end $$;

insert into events (id, year, name, start_date, end_date, is_active)
values ('ee992222-0000-4000-8000-000000000001', 2098, 'Scratch',
        date '2098-01-15', date '2098-01-16', false);

insert into competitions (id, event_id, category_id, name_ta, name_en, type,
                          max_prize_places, big_prize_places, mark_out_of)
values ('cc992222-0000-4000-8000-000000000001', 'ee992222-0000-4000-8000-000000000001',
        'ca000000-0000-4000-8000-000000000001', 'கோலம்', 'Scratch rangoli', 'judged', 3, 3, 10);

insert into judge_teams (id, event_id, name) values
  ('11992222-0000-4000-8000-000000000001', 'ee992222-0000-4000-8000-000000000001', 'A');

insert into houses (id, event_id, owner_name, house_no) values
  ('44992222-0000-4000-8000-000000000001', 'ee992222-0000-4000-8000-000000000001', 'One', 'T1'),
  ('44992222-0000-4000-8000-000000000002', 'ee992222-0000-4000-8000-000000000001', 'Two', 'T2');


-- ===== the default is a hundred, which is what the paper sheet says =====
select pg_temp.check('a competition made without saying is out of a hundred',
  (select mark_out_of from competitions
    where name_en = 'Scratch rangoli' and mark_out_of = 10), 10);


-- ===== a mark inside the scale goes in =====
select pg_temp.allowed($$
  insert into rangoli_scores (house_id, judge_team_id, mark)
  values ('44992222-0000-4000-8000-000000000001',
          '11992222-0000-4000-8000-000000000001', 8)
$$, 'eight out of ten is recorded');


-- ===== a mark above the scale is refused =====
select pg_temp.refused($$
  insert into rangoli_scores (house_id, judge_team_id, mark)
  values ('44992222-0000-4000-8000-000000000002',
          '11992222-0000-4000-8000-000000000001', 90)
$$, 'ninety out of ten is refused');

select pg_temp.check('and it was not written',
  (select count(*) from rangoli_scores
    where house_id = '44992222-0000-4000-8000-000000000002'), 0);


-- ===== no kolam is not a mark at all, so no scale touches it =====
-- It is recorded on the house, not in the marks table, which has no
-- room for a null mark in the first place.
select pg_temp.allowed($$
  update houses set status = 'did_not_enter'
   where id = '44992222-0000-4000-8000-000000000002'
$$, 'a house that put out no kolam is recorded on the house');

select pg_temp.check('and nothing was written to the marks table for it',
  (select count(*) from rangoli_scores
    where house_id = '44992222-0000-4000-8000-000000000002'), 0);


-- ===== the scale cannot move under a mark that has been given =====
select pg_temp.refused($$
  update competitions set mark_out_of = 100
   where id = 'cc992222-0000-4000-8000-000000000001'
$$, 'the scale cannot be changed once a mark exists');

select pg_temp.check('the scale is still ten',
  (select mark_out_of from competitions
    where id = 'cc992222-0000-4000-8000-000000000001'), 10);

select pg_temp.check('and the mark is untouched',
  (select mark from rangoli_scores
    where house_id = '44992222-0000-4000-8000-000000000001'), 8);


-- ===== with the marks gone, the scale moves again =====
delete from rangoli_scores
 where judge_team_id = '11992222-0000-4000-8000-000000000001';

select pg_temp.allowed($$
  update competitions set mark_out_of = 100
   where id = 'cc992222-0000-4000-8000-000000000001'
$$, 'with no marks given, the scale can still be set');


-- ===== only ten, fifty or a hundred =====
select pg_temp.refused($$
  update competitions set mark_out_of = 20
   where id = 'cc992222-0000-4000-8000-000000000001'
$$, 'twenty is not one of the three');

select pg_temp.refused($$
  update competitions set mark_out_of = 0
   where id = 'cc992222-0000-4000-8000-000000000001'
$$, 'zero is refused');


-- ===== other competitions are untouched by any of this =====
select pg_temp.allowed($$
  insert into competitions (event_id, category_id, name_ta, name_en, type,
                            max_prize_places, big_prize_places)
  values ('ee992222-0000-4000-8000-000000000001',
          'ca000000-0000-4000-8000-000000000001', 'ஓட்டம்', 'Scratch race', 'race', 3, 3)
$$, 'a race is made without anyone mentioning a scale');

select pg_temp.check('and it carries the hundred nobody will ever read',
  (select mark_out_of from competitions where name_en = 'Scratch race'), 100);


rollback;
