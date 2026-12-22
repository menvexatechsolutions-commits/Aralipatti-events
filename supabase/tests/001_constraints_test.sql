-- =====================================================================
-- Batch 1.1 check — proves each rule in the schema actually bites.
--
-- Run the whole file in the Supabase SQL editor. Every row must say PASS.
-- It creates fixtures and rolls them back, so nothing is left behind.
-- =====================================================================

begin;

create or replace function pg_temp.expect_fail(stmt text, label text)
returns text
language plpgsql
as $$
begin
  execute stmt;
  return 'FAIL — allowed but should not be: ' || label;
exception when others then
  return 'PASS — ' || label;
end;
$$;

create or replace function pg_temp.expect_ok(stmt text, label text)
returns text
language plpgsql
as $$
begin
  execute stmt;
  return 'PASS — ' || label;
exception when others then
  return 'FAIL — refused but should be allowed: ' || label || ' (' || sqlerrm || ')';
end;
$$;

-- ----------------------------------------------------------- fixtures

insert into events (id, name, year, start_date, end_date, is_active)
values ('11111111-1111-1111-1111-111111111111', 'Test Pongal', 1999, '1999-01-15', '1999-01-16', false);

insert into categories (id, event_id, name_ta, name_en, kind, age_min, age_max, gender)
values ('22222222-2222-2222-2222-222222222222',
        '11111111-1111-1111-1111-111111111111',
        '10 வயதுக்குக் கீழ் சிறுவர்', 'Under 10 boys', 'kids', 5, 9, 'boy');

insert into competitions (id, event_id, category_id, name_ta, name_en, type,
                          max_prize_places, big_prize_places)
values ('33333333-3333-3333-3333-333333333333',
        '11111111-1111-1111-1111-111111111111',
        '22222222-2222-2222-2222-222222222222',
        'ஓட்டப்பந்தயம்', 'Running race', 'race', 3, 3);

insert into houses (id, event_id, house_no, owner_name)
values ('44444444-4444-4444-4444-444444444444',
        '11111111-1111-1111-1111-111111111111', '12', 'Meenatchi Sundaram');

insert into judge_teams (id, event_id, name)
values ('55555555-5555-5555-5555-555555555555',
        '11111111-1111-1111-1111-111111111111', 'Team A');

-- -------------------------------------------------------------- checks

select pg_temp.expect_fail($$
  update competitions set big_prize_places = 5
  where id = '33333333-3333-3333-3333-333333333333'
$$, 'big prizes cannot exceed places (D9)')

union all select pg_temp.expect_fail($$
  insert into competitions (event_id, category_id, name_ta, name_en, type, max_prize_places)
  values ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222',
          'x','x','race', 0)
$$, 'a competition must allow at least one place')

union all select pg_temp.expect_fail($$
  insert into categories (event_id, name_ta, name_en, kind, age_min, age_max, gender)
  values ('11111111-1111-1111-1111-111111111111','x','x','kids', null, null, 'mixed')
$$, 'a kids category must carry both age bounds and a boys/girls split (D8)')

union all select pg_temp.expect_fail($$
  insert into categories (event_id, name_ta, name_en, kind, age_min, age_max, gender)
  values ('11111111-1111-1111-1111-111111111111','x','x','men', 14, null, 'mixed')
$$, 'the adult games start at 16, not earlier (D28)')

union all select pg_temp.expect_fail($$
  insert into categories (event_id, name_ta, name_en, kind, age_min, age_max, gender)
  values ('11111111-1111-1111-1111-111111111111','x','x','open', 5, 9, 'boy')
$$, 'open to all cannot carry an age range or a gender (D27)')

union all select pg_temp.expect_fail($$
  insert into rangoli_scores (house_id, judge_team_id, mark)
  values ('44444444-4444-4444-4444-444444444444','55555555-5555-5555-5555-555555555555', 101)
$$, 'a rangoli mark above 100 is refused')

union all select pg_temp.expect_ok($$
  insert into rangoli_scores (house_id, judge_team_id, mark)
  values ('44444444-4444-4444-4444-444444444444','55555555-5555-5555-5555-555555555555', 88)
$$, 'a valid rangoli mark is accepted')

union all select pg_temp.expect_fail($$
  insert into rangoli_scores (house_id, judge_team_id, mark)
  values ('44444444-4444-4444-4444-444444444444','55555555-5555-5555-5555-555555555555', 90)
$$, 'one team cannot mark the same house twice')

union all select pg_temp.expect_ok($$
  insert into results (competition_id, position, free_text_name, free_text_father_name)
  values ('33333333-3333-3333-3333-333333333333', 1, 'Karthik', 'Murugan')
$$, 'a winner can be recorded by name alone, with no participant row')

union all select pg_temp.expect_fail($$
  insert into results (competition_id, position, free_text_name)
  values ('33333333-3333-3333-3333-333333333333', 1, 'Someone else')
$$, 'no two first places in one competition')

union all select pg_temp.expect_fail($$
  insert into results (competition_id, position, free_text_name)
  values ('33333333-3333-3333-3333-333333333333', 4, 'Fourth')
$$, 'a place beyond the competition cap is refused (D9)')

union all select pg_temp.expect_fail($$
  insert into results (competition_id, position, free_text_name, house_id)
  values ('33333333-3333-3333-3333-333333333333', 2, 'Both', '44444444-4444-4444-4444-444444444444')
$$, 'a result names exactly one winner, not two')

union all select pg_temp.expect_fail($$
  insert into results (competition_id, position, free_text_name, status)
  values ('33333333-3333-3333-3333-333333333333', 2, 'Sneaky', 'published')
$$, 'nothing can be published without an approver (D12)')

union all select pg_temp.expect_fail($$
  insert into results (competition_id, position, team_id)
  values ('33333333-3333-3333-3333-333333333333', 2, null)
$$, 'a result must name some winner')

union all select pg_temp.expect_fail($$
  insert into houses (event_id, house_no, owner_name)
  values ('11111111-1111-1111-1111-111111111111', '12', 'Duplicate')
$$, 'two houses cannot share a number in one event')

union all select pg_temp.expect_fail($$
  insert into events (name, year, start_date, end_date)
  values ('Backwards', 1998, '1998-01-16', '1998-01-15')
$$, 'an event cannot end before it starts');

-- Marks lock once a team has submitted (D23).
update judge_teams set submitted_at = now()
where id = '55555555-5555-5555-5555-555555555555';

select pg_temp.expect_fail($$
  update rangoli_scores set mark = 95
  where judge_team_id = '55555555-5555-5555-5555-555555555555'
$$, 'a submitted judge team can no longer change its marks (D23)');

rollback;
