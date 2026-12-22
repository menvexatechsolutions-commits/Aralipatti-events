-- =====================================================================
-- Phase 6 — registration, and who may do it
--
-- As it stood, any organiser could write any team: `is_organiser()` and
-- nothing more. That is the "anyone with an account" model, and it means
-- the cricket organiser can edit the volleyball squads with nobody able
-- to see who did it. The admin may register for any competition; an
-- organiser only for the competitions assigned to them — the same rule
-- that already governs entering winners, so there is one rule to explain
-- rather than two.
--
-- Participants are people, not entries, so they are not owned by a
-- competition. An organiser may add one, and may correct one while it
-- belongs only to their own competitions; once a person is registered
-- somewhere else too, correcting them is the admin's job, because a
-- rename reaches into another organiser's list.
--
-- Re-runnable.
-- =====================================================================

create or replace function owns_competition(p_competition_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from competitions c
     where c.id = p_competition_id
       and c.organiser_id = auth.uid()
  )
$$;

-- Every competition this participant is registered in belongs to me.
-- `not exists` rather than `exists`, so a person shared with another
-- organiser's competition is out of reach even though one of their
-- registrations is mine.
create or replace function may_edit_participant(p_participant_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
      select 1 from registrations r
       join competitions c on c.id = r.competition_id
      where r.participant_id = p_participant_id and c.organiser_id = auth.uid())
    and not exists (
      select 1 from registrations r
       join competitions c on c.id = r.competition_id
      where r.participant_id = p_participant_id
        and c.organiser_id is distinct from auth.uid())
$$;

grant execute on function owns_competition(uuid), may_edit_participant(uuid)
  to authenticated;


-- ---------------------------------------------------------------------
-- Teams
-- ---------------------------------------------------------------------
drop policy if exists teams_write           on teams;
drop policy if exists teams_admin           on teams;
drop policy if exists teams_organiser_write on teams;

create policy teams_admin on teams for all to authenticated
  using (is_admin()) with check (is_admin());

create policy teams_organiser_write on teams for all to authenticated
  using (is_active_user() and owns_competition(competition_id))
  with check (is_active_user() and owns_competition(competition_id));


-- ---------------------------------------------------------------------
-- Team members — reached through the team, so the team's owner decides
-- ---------------------------------------------------------------------
drop policy if exists team_members_write           on team_members;
drop policy if exists team_members_admin           on team_members;
drop policy if exists team_members_organiser_write on team_members;

create policy team_members_admin on team_members for all to authenticated
  using (is_admin()) with check (is_admin());

create policy team_members_organiser_write on team_members for all to authenticated
  using (
    is_active_user() and exists (
      select 1 from teams t
       where t.id = team_members.team_id and owns_competition(t.competition_id))
  )
  with check (
    is_active_user() and exists (
      select 1 from teams t
       where t.id = team_members.team_id and owns_competition(t.competition_id))
  );


-- ---------------------------------------------------------------------
-- Registrations
-- ---------------------------------------------------------------------
drop policy if exists registrations_write           on registrations;
drop policy if exists registrations_admin           on registrations;
drop policy if exists registrations_organiser_write on registrations;

create policy registrations_admin on registrations for all to authenticated
  using (is_admin()) with check (is_admin());

create policy registrations_organiser_write on registrations for all to authenticated
  using (is_active_user() and owns_competition(competition_id))
  with check (is_active_user() and owns_competition(competition_id));


-- ---------------------------------------------------------------------
-- Participants
-- ---------------------------------------------------------------------
drop policy if exists participants_write            on participants;
drop policy if exists participants_admin            on participants;
drop policy if exists participants_organiser_insert on participants;
drop policy if exists participants_organiser_edit   on participants;

create policy participants_admin on participants for all to authenticated
  using (is_admin()) with check (is_admin());

create policy participants_organiser_insert on participants for insert to authenticated
  with check (is_active_user() and is_organiser());

create policy participants_organiser_edit on participants for update to authenticated
  using (is_active_user() and is_organiser() and may_edit_participant(id))
  with check (is_active_user() and is_organiser() and may_edit_participant(id));


-- ---------------------------------------------------------------------
-- A player belongs to one team per competition.
--
-- Not a warning: two teams fielding the same person is a dispute on the
-- day, and the second organiser to type the name should find out then,
-- not afterwards. Names are compared with case and spacing ignored.
-- ---------------------------------------------------------------------
alter table team_members add column if not exists competition_id uuid
  references competitions (id) on delete cascade;

-- Kept in step by a trigger rather than by the screens, because the rule
-- has to hold however a row arrives.
create or replace function team_member_competition()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  select competition_id into new.competition_id from teams where id = new.team_id;
  return new;
end;
$$;

drop trigger if exists team_members_set_competition on team_members;
create trigger team_members_set_competition
  before insert or update of team_id on team_members
  for each row execute function team_member_competition();

update team_members m
   set competition_id = t.competition_id
  from teams t
 where t.id = m.team_id and m.competition_id is null;

-- Names compared with case and runs of spaces ignored, so "Raja  Kumar"
-- and "raja kumar" are the same man.
create unique index if not exists team_members_one_team_per_competition
  on team_members (
    competition_id,
    lower(regexp_replace(coalesce(plain_name, ''), '\s+', ' ', 'g'))
  )
  where plain_name is not null;

create unique index if not exists team_members_one_team_per_competition_person
  on team_members (competition_id, participant_id)
  where participant_id is not null;
