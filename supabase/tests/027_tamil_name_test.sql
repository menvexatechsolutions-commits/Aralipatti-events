-- =====================================================================
-- D109 check - a name in both scripts.
--
-- owner_name is what somebody typed. owner_name_ta is the Tamil
-- spelling a person looked at and accepted. The app never writes the
-- second on its own, so the only thing the database has to do is hold
-- it, let it be empty, and let a judge find a house by either.
--
-- Every row must say PASS. Rolls itself back.
-- =====================================================================

begin;

create function pg_temp.check(label text, got bigint, want bigint) returns text language sql as $$
  select case when got = want then 'PASS - ' else 'FAIL (saw ' || coalesce(got::text,'nothing') || ', expected ' || want || ') - ' end || label
$$;

insert into houses (id, event_id, owner_name, owner_name_ta, house_no)
select 'd4990000-0000-4000-8000-000000000001', e.id, 'Meenal', 'மீனாள்', 'TN-1'
  from events e where e.year = 2027;

insert into houses (id, event_id, owner_name, house_no)
select 'd4990000-0000-4000-8000-000000000002', e.id, 'Saroja', 'TN-2'
  from events e where e.year = 2027;


-- ===== a house can have one spelling or two =====
select pg_temp.check('a Tamil spelling is kept beside the typed one',
  (select count(*) from houses
    where id = 'd4990000-0000-4000-8000-000000000001'
      and owner_name = 'Meenal' and owner_name_ta = 'மீனாள்'), 1);

select pg_temp.check('and a house with no Tamil spelling is still a house',
  (select count(*) from houses
    where id = 'd4990000-0000-4000-8000-000000000002'
      and owner_name_ta is null), 1);


-- ===== the search looks in both =====
select pg_temp.check('searching the typed name finds it',
  (select count(*) from find_similar_houses(
     (select id from events where year = 2027), null, 'Meenal', null)
    where id = 'd4990000-0000-4000-8000-000000000001'), 1);

select pg_temp.check('searching the Tamil spelling finds the same house',
  (select count(*) from find_similar_houses(
     (select id from events where year = 2027), null, 'மீனாள்', null)
    where id = 'd4990000-0000-4000-8000-000000000001'), 1);

select pg_temp.check('a house with no Tamil spelling is still found by what was typed',
  (select count(*) from find_similar_houses(
     (select id from events where year = 2027), null, 'Saroja', null)
    where id = 'd4990000-0000-4000-8000-000000000002'), 1);

select pg_temp.check('and a name nobody has is found nowhere',
  (select count(*) from find_similar_houses(
     (select id from events where year = 2027), null, 'Zqxwv', null)), 0);


-- ===== and it still hands back no mobile number =====
select pg_temp.check('the search returns no mobile number column',
  (select count(*) from unnest(
     (select proargnames from pg_proc where proname = 'find_similar_houses')
   ) as n where n = 'owner_phone'), 0);

select pg_temp.check('there is one search function, not two',
  (select count(*) from pg_proc where proname = 'find_similar_houses'), 1);


rollback;
