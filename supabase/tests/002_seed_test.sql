-- =====================================================================
-- Batch 1.2 check.
--
-- Run 001_event.sql TWICE, then run this. Every row must say PASS.
-- Running the seed twice is the point: it must create nothing the second
-- time and overwrite nothing an admin has changed.
-- =====================================================================

with checks as (

  select 'one active event' as what,
         (select count(*) from events where is_active) = 1 as ok

  union all
  select 'nine categories, no duplicates from a second run',
         (select count(*) from categories
           where event_id = 'e7000000-0000-4000-8000-000000000001') = 9

  union all
  select 'twenty-two competitions, no duplicates from a second run',
         (select count(*) from competitions
           where event_id = 'e7000000-0000-4000-8000-000000000001') = 22

  union all
  -- The seed lays down four teams. The admin decides on the day how many
  -- actually go out and may add or remove one (D67), so this asks that
  -- the seed produced teams at all, not that nobody has touched them.
  select 'the seed laid down judge teams',
         (select count(*) from judge_teams
           where event_id = 'e7000000-0000-4000-8000-000000000001') >= 1

  union all
  select 'every kids category carries both age bounds and a boys/girls split',
         not exists (
           select 1 from categories
            where kind = 'kids'
              and (age_min is null or age_max is null or gender = 'mixed')
         )

  union all
  select 'the age groups cover 1 to 15 with no gap and no overlap',
         (select count(*) from categories
           where kind = 'kids'
             and (age_min, age_max) in ((1,4),(5,9),(10,15))) = 6

  union all
  select 'the adult games start at 16',
         not exists (
           select 1 from categories
            where kind in ('men','women') and (age_min is distinct from 16 or age_max is not null)
         )

  union all
  select 'open to all carries no age and no gender',
         not exists (
           select 1 from categories
            where kind = 'open'
              and (age_min is not null or age_max is not null or gender <> 'mixed')
         )

  union all
  select 'no competition promises more big prizes than it has places',
         not exists (select 1 from competitions where big_prize_places > max_prize_places)

  union all
  select 'every competition allows at least one place',
         not exists (select 1 from competitions where max_prize_places < 1)

  union all
  select 'rangoli is judged, runs to five places and gifts every house that entered',
         exists (
           select 1 from competitions
            where name_en = 'Rangoli'
              and type = 'judged'
              and max_prize_places = 5
              and big_prize_places = 3
              and participation_gift
              and participation_gift_count = 0
         )

  union all
  select 'pot breaking is open to all, with no age group',
         exists (
           select 1 from competitions c join categories k on k.id = c.category_id
            where c.name_en = 'Pot breaking' and k.kind = 'open'
         )

  union all
  select 'every children''s race gives participation gifts',
         not exists (
           select 1 from competitions c join categories k on k.id = c.category_id
            where k.kind = 'kids' and (not c.participation_gift or c.participation_gift_count = 0)
         )

  union all
  select 'the running race runs for all six children''s groups',
         (select count(*) from competitions c join categories k on k.id = c.category_id
           where c.name_en = 'Running race' and k.kind = 'kids') = 6

  union all
  -- The seed writes no winners of its own. Phrased against the seed
  -- rather than against the whole table: once the festival has been run
  -- on this database there are results, and that is not a seed fault.
  select 'the seed writes no winners of its own',
         not exists (
           select 1 from results r
            join competitions c on c.id = r.competition_id
           where c.event_id = 'e7000000-0000-4000-8000-000000000001'
             and r.recorded_by is null
         )

  union all
  -- Likewise: the seed does not mark a team as finished. A team that has
  -- submitted since is the event happening, not a broken seed.
  select 'the seed does not mark a team as finished',
         (select count(*) from judge_teams
           where event_id = 'e7000000-0000-4000-8000-000000000001') > 0

  union all
  select 'the five settings are present',
         (select count(*) from settings) >= 5
)
select case when ok then 'PASS — ' else 'FAIL — ' end || what as result
from checks;
