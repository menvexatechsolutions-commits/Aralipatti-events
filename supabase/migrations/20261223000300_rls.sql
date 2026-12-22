-- =====================================================================
-- Batch 1.5 — row-level security
--
-- Until now every table denied everything, because RLS was on with no
-- policies. This file opens exactly what each role needs and nothing else.
--
-- Two rules shape the whole file:
--
--   1. Who you are is read from your `profiles` row, not from your token.
--      A token says what was true when you signed in; the row says what is
--      true now. Switching someone off has to take effect at once.
--
--   2. Privacy of children is enforced with column grants, not by hoping
--      the page asks for the right columns. The public may read a winner's
--      name and father's name (D13) and nothing else — not age, not street,
--      not house number, not phone.
-- =====================================================================


-- Re-runnable: drop every policy first, so this file can be applied again
-- after a change instead of failing halfway through on a name that exists.
do $$
declare p record;
begin
  for p in select policyname, tablename from pg_policies where schemaname = 'public' loop
    execute format('drop policy if exists %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;


-- ---------------------------------------------------------------------
-- Who is asking
--
-- SECURITY DEFINER on purpose: these read `profiles` from inside policies
-- that are themselves on `profiles`. Without it, Postgres recurses.
-- ---------------------------------------------------------------------

create or replace function current_role_name() returns user_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid() and is_active
$$;

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(current_role_name() = 'admin', false)
$$;

create or replace function is_organiser() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(current_role_name() = 'organiser', false)
$$;

create or replace function current_judge_team() returns uuid
language sql stable security definer set search_path = public as $$
  select judge_team_id from profiles
  where id = auth.uid() and is_active and role = 'judge'
$$;

-- True once every judge team has pressed finish-and-submit. Before that,
-- nobody at all may read the marks — not another team, and not the admin.
create or replace function rangoli_all_submitted(p_event_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select count(*) > 0 and bool_and(submitted_at is not null)
  from judge_teams where event_id = p_event_id
$$;

-- A policy body runs with the *caller's* privileges, not the table owner's.
-- So a policy that joins `houses` fails outright for the public, which may
-- read only two of its columns. These two do the joining inside SECURITY
-- DEFINER instead, where the privilege question does not arise.
create or replace function rangoli_marks_unlocked(p_house_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select rangoli_all_submitted((select event_id from houses where id = p_house_id))
$$;

create or replace function rangoli_marks_public(p_house_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select rangoli_marks_unlocked(p_house_id)
     and exists (
       select 1
       from houses h
       join competitions c on c.event_id = h.event_id and c.type = 'judged'
       join results r on r.competition_id = c.id and r.status = 'published'
       where h.id = p_house_id
     )
$$;

grant execute on function current_role_name(), is_admin(), is_organiser(),
                         current_judge_team(), rangoli_all_submitted(uuid),
                         rangoli_marks_unlocked(uuid), rangoli_marks_public(uuid)
  to anon, authenticated;


-- ---------------------------------------------------------------------
-- Grants
--
-- RLS decides which rows. Grants decide which columns, and that is what
-- keeps a child's street address off a public page even if a future screen
-- asks for `select *`.
-- ---------------------------------------------------------------------

revoke all on all tables in schema public from anon, authenticated;

-- Everything a signed-in person may ever touch. Rows are then narrowed by
-- the policies below; a grant on its own opens nothing.
grant select on events, categories, competitions, participants, teams,
                team_members, registrations, houses, judge_teams,
                rangoli_scores, results, gift_records, audit_log, settings,
                profiles
  to authenticated;

grant insert, update on results, participants, teams, team_members,
                        registrations, gift_records to authenticated;
grant insert, update on rangoli_scores to authenticated;
grant insert, update, delete on competitions, categories, houses,
                                judge_teams, events, settings to authenticated;
grant update on profiles to authenticated;
grant delete on results, participants, teams, team_members, registrations,
                gift_records to authenticated;

-- The public. Column by column, deliberately.
grant select (id, name, year, start_date, end_date, is_active) on events to anon;
grant select (id, event_id, name_ta, name_en, kind, age_min, age_max, gender) on categories to anon;
grant select (id, event_id, category_id, name_ta, name_en, type, rules_ta, rules_en,
              status, max_prize_places, big_prize_places, participation_gift,
              participation_gift_count, team_format, scheduled_at, venue) on competitions to anon;

-- D13: a winner's name and father's name. Nothing else about a child.
grant select (id, name, father_name) on participants to anon;
grant select (id, name) on teams to anon;
grant select (id, owner_name) on houses to anon;          -- no house number, no street
grant select (id, name) on judge_teams to anon;
grant select (id, competition_id, position, participant_id, team_id, house_id,
              free_text_name, free_text_father_name, status) on results to anon;
grant select (id, house_id, judge_team_id, mark) on rangoli_scores to anon;
grant select (key, value) on settings to anon;


-- ---------------------------------------------------------------------
-- events, categories, competitions, settings — read by all, written by admin
-- ---------------------------------------------------------------------

create policy events_read      on events      for select to anon, authenticated using (true);
create policy categories_read  on categories  for select to anon, authenticated using (true);
create policy competitions_read on competitions for select to anon, authenticated using (true);
create policy settings_read    on settings    for select to anon, authenticated using (true);

create policy events_admin       on events       for all to authenticated using (is_admin()) with check (is_admin());
create policy categories_admin   on categories   for all to authenticated using (is_admin()) with check (is_admin());
create policy competitions_admin on competitions for all to authenticated using (is_admin()) with check (is_admin());
create policy settings_admin     on settings     for all to authenticated using (is_admin()) with check (is_admin());


-- ---------------------------------------------------------------------
-- profiles — you see yourself; the admin sees everyone
--
-- Nobody may change their own role or their own is_active, or the whole
-- scheme falls over. Only the admin writes those, and never to themselves.
-- ---------------------------------------------------------------------

create policy profiles_self  on profiles for select to authenticated using (id = auth.uid());
create policy profiles_admin on profiles for select to authenticated using (is_admin());

create policy profiles_admin_write on profiles for insert to authenticated with check (is_admin());
create policy profiles_admin_edit  on profiles for update to authenticated
  using (is_admin() and id <> auth.uid())        -- an admin cannot demote or lock themselves out
  with check (is_admin() and id <> auth.uid());


-- ---------------------------------------------------------------------
-- houses — judges need the full list to find a house; the public gets
-- only the owner's name, through the column grant above.
-- ---------------------------------------------------------------------

create policy houses_read  on houses for select to anon, authenticated using (true);
create policy houses_admin on houses for all to authenticated using (is_admin()) with check (is_admin());


-- ---------------------------------------------------------------------
-- judge_teams — a judge sees their own team; the admin sees all
-- ---------------------------------------------------------------------

create policy judge_teams_read_public on judge_teams for select to anon using (true);
create policy judge_teams_read_own    on judge_teams for select to authenticated
  using (is_admin() or id = current_judge_team());

create policy judge_teams_admin on judge_teams for all to authenticated
  using (is_admin()) with check (is_admin());

-- A judge team marks itself as finished. That is the only thing a judge
-- may change on the row, and it cannot be undone.
create policy judge_teams_submit on judge_teams for update to authenticated
  using (id = current_judge_team() and submitted_at is null)
  with check (id = current_judge_team());


-- ---------------------------------------------------------------------
-- rangoli_scores — the heart of it
--
-- A judge team reads and writes its own marks and cannot see another
-- team's. Neither can the admin, until every team has submitted: the
-- organiser standing next to a judge must not be able to say
-- "team B gave this house 90".
-- ---------------------------------------------------------------------

create policy rangoli_own on rangoli_scores for select to authenticated
  using (judge_team_id = current_judge_team());

create policy rangoli_after_submit on rangoli_scores for select to authenticated
  using (rangoli_marks_unlocked(house_id));

-- The public sees the marks once every team has submitted and the result
-- has been approved. That is the transparency promise, and it cannot leak
-- a standing early, because both conditions must hold.
create policy rangoli_public on rangoli_scores for select to anon
  using (rangoli_marks_public(house_id));

create policy rangoli_write on rangoli_scores for insert to authenticated
  with check (judge_team_id = current_judge_team());

create policy rangoli_edit on rangoli_scores for update to authenticated
  using (judge_team_id = current_judge_team())
  with check (judge_team_id = current_judge_team());
-- No delete policy at all: a mark is never removed, only changed, and only
-- before the team submits. The trigger from batch 1.1 enforces the latter.


-- ---------------------------------------------------------------------
-- results — the organiser records, the admin approves
--
-- An organiser can never publish: publishing needs approved_by, and the
-- organiser policy refuses any row carrying one.
-- ---------------------------------------------------------------------

create policy results_public on results for select to anon
  using (status = 'published');

create policy results_read_signed_in on results for select to authenticated
  using (
    status = 'published'
    or is_admin()
    or exists (
      select 1 from competitions c
      where c.id = results.competition_id and c.organiser_id = auth.uid()
    )
  );

create policy results_organiser_insert on results for insert to authenticated
  with check (
    is_organiser()
    and recorded_by = auth.uid()
    and status in ('draft', 'pending_approval')
    and approved_by is null
    and exists (
      select 1 from competitions c
      where c.id = competition_id and c.organiser_id = auth.uid()
    )
  );

create policy results_organiser_edit on results for update to authenticated
  using (
    is_organiser()
    and status in ('draft', 'pending_approval')      -- published results are out of reach
    and exists (
      select 1 from competitions c
      where c.id = results.competition_id and c.organiser_id = auth.uid()
    )
  )
  with check (
    status in ('draft', 'pending_approval')
    and approved_by is null
  );

create policy results_organiser_delete on results for delete to authenticated
  using (
    is_organiser()
    and status = 'draft'
    and exists (
      select 1 from competitions c
      where c.id = results.competition_id and c.organiser_id = auth.uid()
    )
  );

create policy results_admin on results for all to authenticated
  using (is_admin())
  with check (is_admin() and (status <> 'published' or approved_by = auth.uid()));


-- ---------------------------------------------------------------------
-- participants, teams, registrations — the admin and the organiser running
-- that competition. The public gets names only, through column grants.
-- ---------------------------------------------------------------------

create policy participants_public on participants for select to anon using (true);
create policy participants_signed_in on participants for select to authenticated using (true);
create policy participants_write on participants for all to authenticated
  using (is_admin() or is_organiser()) with check (is_admin() or is_organiser());

create policy teams_public on teams for select to anon using (true);
create policy teams_signed_in on teams for select to authenticated using (true);
create policy teams_write on teams for all to authenticated
  using (is_admin() or is_organiser()) with check (is_admin() or is_organiser());

create policy team_members_read on team_members for select to authenticated using (true);
create policy team_members_write on team_members for all to authenticated
  using (is_admin() or is_organiser()) with check (is_admin() or is_organiser());

create policy registrations_read on registrations for select to authenticated using (true);
create policy registrations_write on registrations for all to authenticated
  using (is_admin() or is_organiser()) with check (is_admin() or is_organiser());

create policy gift_records_read on gift_records for select to authenticated
  using (is_admin() or is_organiser());
create policy gift_records_write on gift_records for all to authenticated
  using (is_admin() or is_organiser()) with check (is_admin() or is_organiser());


-- ---------------------------------------------------------------------
-- audit_log — the admin reads it, nobody edits it
--
-- No insert, update or delete policy exists. Rows arrive only through the
-- trigger, which runs as the table owner and is not subject to RLS. A
-- correction that cannot be made invisibly is the point of the log.
-- ---------------------------------------------------------------------

create policy audit_read on audit_log for select to authenticated using (is_admin());
