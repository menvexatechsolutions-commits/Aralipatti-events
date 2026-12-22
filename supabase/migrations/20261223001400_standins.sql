-- =====================================================================
-- A stand-in for an organiser who cannot be at their competition
--
-- An organiser called away by work needs somebody else to run their game.
-- Today that means the admin reassigning the competition, which is one
-- more thing for the admin to do on the busiest morning of the year — and
-- it takes the game away from the original organiser, who may well be
-- back by the afternoon.
--
-- So: a competition keeps its organiser, and gains any number of
-- stand-ins. A stand-in can do everything on that competition the
-- organiser can, and nothing anywhere else.
--
-- Two deliberate limits.
--
-- A stand-in must already have an account. An organiser cannot create
-- one: creating accounts means setting roles and PINs, and an organiser
-- who could do that could make themselves an admin. Accounts stay with
-- the admin, who can make one in a few seconds beforehand.
--
-- And every add and remove is written to the audit log, because this is a
-- permission change. If a result is disputed afterwards, who was allowed
-- to enter it, and who allowed them, must both be answerable.
--
-- Re-runnable.
-- =====================================================================

create table if not exists competition_helpers (
  id             uuid primary key default gen_random_uuid(),
  competition_id uuid not null references competitions (id) on delete cascade,
  profile_id     uuid not null references profiles (id)     on delete cascade,
  added_by       uuid references profiles (id) on delete set null,
  added_at       timestamptz not null default now(),
  constraint competition_helpers_once unique (competition_id, profile_id)
);

alter table competition_helpers enable row level security;


-- `owns_competition` now means "the organiser, or a stand-in they named".
-- Rewritten rather than copied, so every policy that already calls it —
-- registration, teams, squads — picks the stand-in up without being
-- touched, and there is no second rule to keep in step with the first.
create or replace function owns_competition(p_competition_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
      select 1 from competitions c
       where c.id = p_competition_id and c.organiser_id = auth.uid())
    or exists (
      select 1 from competition_helpers h
       where h.competition_id = p_competition_id and h.profile_id = auth.uid())
$$;

-- Only the competition's own organiser, or the admin, may name a
-- stand-in. A stand-in cannot name further stand-ins: that would let one
-- hand-over quietly spread to people the organiser never agreed to.
create or replace function is_competition_organiser(p_competition_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from competitions c
     where c.id = p_competition_id and c.organiser_id = auth.uid())
$$;

grant execute on function is_competition_organiser(uuid) to authenticated;
grant select, insert, update, delete on competition_helpers to authenticated;
grant select (id, competition_id, profile_id) on competition_helpers to anon;


drop policy if exists helpers_read      on competition_helpers;
drop policy if exists helpers_admin     on competition_helpers;
drop policy if exists helpers_organiser on competition_helpers;

-- Everyone signed in can see who is standing in for whom. A hidden
-- permission is a worse problem than a visible one.
create policy helpers_read on competition_helpers for select to authenticated
  using (is_active_user());

create policy helpers_admin on competition_helpers for all to authenticated
  using (is_admin()) with check (is_admin());

create policy helpers_organiser on competition_helpers for all to authenticated
  using (is_active_user() and is_competition_organiser(competition_id))
  with check (
    is_active_user()
    and is_competition_organiser(competition_id)
    -- Only somebody who already has an account, and an active one.
    and exists (
      select 1 from profiles p
       where p.id = competition_helpers.profile_id
         and p.is_active
         and p.role in ('organiser', 'admin'))
  );


-- A permission change is audited like one.
drop trigger if exists audit_helpers on competition_helpers;
create trigger audit_helpers
  after insert or delete on competition_helpers
  for each row execute function audit_write();


-- ---------------------------------------------------------------------
-- The result policies tested `competitions.organiser_id` themselves, so a
-- stand-in could register a team but not record who won — which is the
-- one thing a stand-in is there to do. They go through `owns_competition`
-- now, like everything else, so there is a single answer to "is this my
-- competition" and it cannot drift.
-- ---------------------------------------------------------------------
drop policy if exists results_organiser_insert on results;
drop policy if exists results_organiser_edit   on results;
drop policy if exists results_organiser_delete on results;

create policy results_organiser_insert on results for insert to authenticated
  with check (
    is_organiser()
    and is_active_user()
    and recorded_by = auth.uid()
    and status in ('draft', 'pending_approval')
    and approved_by is null
    and owns_competition(competition_id)
  );

create policy results_organiser_edit on results for update to authenticated
  using (
    is_organiser()
    and is_active_user()
    and status in ('draft', 'pending_approval')   -- published results are out of reach
    and owns_competition(results.competition_id)
  )
  with check (
    status in ('draft', 'pending_approval')
    and approved_by is null
  );

create policy results_organiser_delete on results for delete to authenticated
  using (
    is_organiser()
    and is_active_user()
    and status = 'draft'
    and owns_competition(results.competition_id)
  );


-- ---------------------------------------------------------------------
-- The "must already have an active organiser account" check read
-- `profiles` from inside the policy — and a policy body runs with the
-- *caller's* privileges. An organiser cannot read other people's profile
-- rows, so the check found nothing and refused every hand-over, including
-- the valid ones. The same trap the rangoli policies hit.
--
-- The question is asked inside SECURITY DEFINER instead, where the
-- privilege question does not arise. It answers one yes-or-no about a
-- person whose id the caller already holds, and returns nothing else.
-- ---------------------------------------------------------------------
create or replace function can_be_helper(p_profile_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles p
     where p.id = p_profile_id
       and p.is_active
       and p.role in ('organiser', 'admin'))
$$;

grant execute on function can_be_helper(uuid) to authenticated;

drop policy if exists helpers_organiser on competition_helpers;

create policy helpers_organiser on competition_helpers for all to authenticated
  using (is_active_user() and is_competition_organiser(competition_id))
  with check (
    is_active_user()
    and is_competition_organiser(competition_id)
    and can_be_helper(profile_id)
  );


-- ---------------------------------------------------------------------
-- A result has exactly one subject: a person, a team, a house, or a typed
-- name. So when the winner is a registered team, the result holds the
-- team's id and nothing else — no second copy of the name to drift out of
-- step with it.
--
-- `team_id` is `on delete set null`, which with that constraint means
-- removing a team that has already won fails on a constraint nobody can
-- read. Say it plainly instead, and only for results that are published:
-- a team can still be removed while its result is a draft, which is the
-- case where somebody is fixing a mistake.
-- ---------------------------------------------------------------------
create or replace function keep_published_winners()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (
    select 1 from results r
     where r.status = 'published'
       and (r.team_id = old.id or r.participant_id = old.id))
  then
    raise exception
      'This % has won a published prize and cannot be removed. Ask the admin to correct the result first.',
      tg_argv[0];
  end if;
  return old;
end;
$$;

drop trigger if exists teams_keep_winners on teams;
create trigger teams_keep_winners
  before delete on teams
  for each row execute function keep_published_winners('team');

drop trigger if exists participants_keep_winners on participants;
create trigger participants_keep_winners
  before delete on participants
  for each row execute function keep_published_winners('person');
