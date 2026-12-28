-- =====================================================================
-- D103 check - removing a competition, and what it takes with it.
--
-- Every foreign key pointing at competitions cascades: registrations,
-- teams, team members, gift records and results. The only thing standing
-- in the way of a result going with it is a trigger that refuses to
-- delete a PUBLISHED one. A winner an organiser recorded an hour ago and
-- sent up for approval is not published, so the cascade would have taken
-- it without a word - the organiser's work, gone, with nothing on screen
-- to say so.
--
-- These rows prove what the database does. The screen asks first and
-- refuses to offer the button at all when a winner is recorded, which is
-- the part that keeps it from ever being tried.
--
-- Every row must say PASS. Rolls itself back.
-- =====================================================================

begin;

alter table profiles drop constraint if exists profiles_id_fkey;

insert into profiles (id, phone, full_name, role) values
  ('99990000-0000-4000-8000-000000000001', '9900000001', 'The admin', 'admin');

create function pg_temp.check(label text, got bigint, want bigint) returns text language sql as $$
  select case when got = want then 'PASS - ' else 'FAIL (saw ' || got || ', expected ' || want || ') - ' end || label
$$;

create function pg_temp.refused(stmt text, label text) returns text language plpgsql as $$
declare n bigint;
begin
  execute stmt;
  get diagnostics n = row_count;
  if n = 0 then return 'PASS - ' || label; end if;
  return 'FAIL - ' || label || ' (' || n || ' row(s) went through)';
exception when others then
  return 'PASS - ' || label;
end $$;

create function pg_temp.allowed(stmt text, label text) returns text language plpgsql as $$
declare n bigint;
begin
  execute stmt;
  get diagnostics n = row_count;
  if n > 0 then return 'PASS - ' || label; end if;
  return 'FAIL - ' || label || ' (nothing changed)';
exception when others then
  return 'FAIL - ' || label || ' (' || sqlerrm || ')';
end $$;


-- ===== a competition nobody has touched goes =====
insert into competitions (event_id, category_id, name_ta, name_en, type, max_prize_places, big_prize_places)
select e.id, 'ca000000-0000-4000-8000-000000000001', 'சோதனை ஒன்று', 'Scratch one', 'race', 3, 3
  from events e where e.year = 2027;

select pg_temp.allowed($$
  delete from competitions where name_en = 'Scratch one'
$$, 'a competition nobody has touched can be removed');


-- ===== one with a published winner is refused =====
insert into competitions (event_id, category_id, name_ta, name_en, type, max_prize_places, big_prize_places)
select e.id, 'ca000000-0000-4000-8000-000000000001', 'சோதனை இரண்டு', 'Scratch two', 'race', 3, 3
  from events e where e.year = 2027;

insert into results (competition_id, position, free_text_name, status, approved_by, approved_at)
select id, 1, 'Published winner', 'published', '99990000-0000-4000-8000-000000000001', now()
  from competitions where name_en = 'Scratch two';

select pg_temp.refused($$
  delete from competitions where name_en = 'Scratch two'
$$, 'one with a published winner is refused by the database');

select pg_temp.check(
  'and the published winner is still there',
  (select count(*) from results where free_text_name = 'Published winner'), 1);


-- ===== one with a winner only WAITING for approval is not =====
-- This is the hole. The database allows it, so the screen must not offer
-- it: deleteCompetition counts results first and refuses, and the form
-- shows a line instead of a button.
insert into competitions (event_id, category_id, name_ta, name_en, type, max_prize_places, big_prize_places)
select e.id, 'ca000000-0000-4000-8000-000000000001', 'சோதனை மூன்று', 'Scratch three', 'race', 3, 3
  from events e where e.year = 2027;

insert into results (competition_id, position, free_text_name, status)
select id, 1, 'Waiting winner', 'pending_approval'
  from competitions where name_en = 'Scratch three';

select pg_temp.check(
  'a winner waiting for approval does NOT stop the database deleting it',
  (select count(*) from results where free_text_name = 'Waiting winner'), 1);

select pg_temp.allowed($$
  delete from competitions where name_en = 'Scratch three'
$$, 'so the cascade goes through - which is why the screen asks first');

select pg_temp.check(
  'and the organisers work went with it, every row of it',
  (select count(*) from results where free_text_name = 'Waiting winner'), 0);


-- ===== registrations and teams go too, which the screen now says =====
insert into competitions (event_id, category_id, name_ta, name_en, type, max_prize_places, big_prize_places, team_format)
select e.id, 'ca000000-0000-4000-8000-000000000007', 'சோதனை நான்கு', 'Scratch four', 'team', 3, 3, 'knockout'
  from events e where e.year = 2027;

insert into teams (competition_id, name, captain_name)
select id, 'Scratch team', 'Captain' from competitions where name_en = 'Scratch four';

insert into team_members (team_id, competition_id, plain_name)
select t.id, t.competition_id, 'A player' from teams t where t.name = 'Scratch team';

insert into registrations (competition_id, team_id)
select t.competition_id, t.id from teams t where t.name = 'Scratch team';

select pg_temp.check('the team is registered', (select count(*) from teams where name = 'Scratch team'), 1);

select pg_temp.allowed($$
  delete from competitions where name_en = 'Scratch four'
$$, 'removing a team competition is allowed when no winner is recorded');

select pg_temp.check('its team went with it', (select count(*) from teams where name = 'Scratch team'), 0);
select pg_temp.check('and its players', (select count(*) from team_members where plain_name = 'A player'), 0);

rollback;
