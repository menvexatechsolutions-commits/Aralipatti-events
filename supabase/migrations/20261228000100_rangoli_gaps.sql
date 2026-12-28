-- =====================================================================
-- D73-D76 — the gaps a walk-through of rangoli day turned up
--
-- Four of them, and the first was losing houses in silence.
--
-- D73  A team that has pressed finish-and-send can no longer add a
--      house. It could before: the policy asked only whether the caller
--      was in a judge team, never whether that team had finished. The
--      house went on the shared list, the mark was then refused by the
--      lock trigger, and the house sat there with no marks at all. It
--      never reached the standings, so the family got nothing and
--      nobody was told. Silent loss is the worst kind.
--
-- D74  The admin can reopen a team. Finish-and-send had no undo at all:
--      a judge who pressed it at ten in the morning with three streets
--      left was finished for the day, because nothing on any screen
--      could clear the flag. Now the admin can, and every reopen is
--      written to the audit log with their name on it.
--
-- D75  Publishing writes the whole ranking, not the top few. The rest
--      existed only in an admin-only gift list, so the village saw
--      three names and no sign of the other forty houses. The prize cut
--      line is drawn on the page from the competition's own settings,
--      which is where it belongs - a cut line is a presentation, not a
--      reason to withhold rows.
--
-- D76  The public can no longer see what each judge team gave. The
--      average is the result; who gave what is between the teams. In a
--      village where the judges are the neighbours, "team B gave my
--      house 45" is a quarrel, and the grant that allowed it was open
--      to anyone with the project URL, not only to people reading the
--      page.
--
-- Re-runnable.
-- =====================================================================


-- ---------------------------------------------------------------------
-- D73 — a finished team adds nothing more
-- ---------------------------------------------------------------------

-- SECURITY DEFINER because a policy body runs as the caller, and we want
-- this to answer the same way whoever asks.
create or replace function current_judge_team_open()
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from judge_teams
     where id = current_judge_team()
       and submitted_at is null
  );
$$;

revoke execute on function current_judge_team_open() from public, anon;
grant execute on function current_judge_team_open() to authenticated;

comment on function current_judge_team_open() is
  'True while the caller''s judge team has not pressed finish-and-send.';

drop policy if exists houses_judge_add on houses;
create policy houses_judge_add on houses for insert to authenticated
  with check (current_judge_team_open());


-- ---------------------------------------------------------------------
-- D74 — the admin can reopen a team
--
-- Deliberately not a plain update policy for judges: reopening is the
-- admin's decision, taken out loud, and the audit row is the record of
-- it. A judge who could reopen themselves could also change a mark
-- after seeing how the other teams were getting on.
-- ---------------------------------------------------------------------

create or replace function rangoli_reopen(p_team_id uuid, p_reason text default null)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_before judge_teams%rowtype;
begin
  if not (is_admin() and is_active_user()) then
    raise exception 'Only an admin can reopen a judge team.';
  end if;

  select * into v_before from judge_teams where id = p_team_id;
  if v_before.id is null then
    raise exception 'No such judge team.';
  end if;

  if v_before.submitted_at is null then
    return false;                       -- already open; nothing to undo
  end if;

  -- A published result was decided on these marks. Changing them after
  -- the fact would make the published list a lie, so the admin has to
  -- deal with the result first.
  if exists (
    select 1
      from results r
      join competitions c on c.id = r.competition_id
     where c.event_id = v_before.event_id
       and c.type = 'judged'
       and r.status = 'published'
  ) then
    raise exception 'The rangoli result is already published. Reopening a team now would change marks the village has already been shown.';
  end if;

  update judge_teams set submitted_at = null where id = p_team_id;

  insert into audit_log (entity, entity_id, action, before, after, actor_id, reason)
  values ('judge_teams', p_team_id, 'reopen',
          to_jsonb(v_before),
          to_jsonb((select j from judge_teams j where j.id = p_team_id)),
          auth.uid(), p_reason);

  return true;
end $$;

revoke execute on function rangoli_reopen(uuid, text) from public, anon;
grant execute on function rangoli_reopen(uuid, text) to authenticated;


-- ---------------------------------------------------------------------
-- D75 — publish the whole ranking
--
-- Same function, one filter gone. Houses already published are still
-- left alone: correcting a published winner needs a person and a
-- reason, not a re-press.
-- ---------------------------------------------------------------------

create or replace function rangoli_publish(p_event_id uuid)
returns table (written int, places int)
language plpgsql security definer set search_path = public as $$
declare
  v_comp    competitions%rowtype;
  v_actor   uuid := auth.uid();
  v_written int := 0;
begin
  if not (is_admin() and is_active_user()) then
    raise exception 'Only an admin can publish the rangoli result.';
  end if;

  select * into v_comp
    from competitions
   where event_id = p_event_id and type = 'judged'
   limit 1;

  if v_comp.id is null then
    raise exception 'There is no judged competition in this event.';
  end if;

  if not rangoli_all_submitted(p_event_id) then
    raise exception 'Not every judge team has finished. The averages are not final yet (D2).';
  end if;

  delete from results
   where competition_id = v_comp.id
     and status <> 'published';

  insert into results (competition_id, position, house_id,
                       status, recorded_by, approved_by, approved_at)
  select v_comp.id, s.place::int, s.house_id,
         'published', v_actor, v_actor, now()
    from rangoli_standings(p_event_id) s
   where not exists (
       select 1 from results r
        where r.competition_id = v_comp.id
          and r.house_id = s.house_id
          and r.status = 'published'
     );

  get diagnostics v_written = row_count;

  return query select v_written, v_comp.max_prize_places;
end $$;

revoke execute on function rangoli_publish(uuid) from public, anon;
grant execute on function rangoli_publish(uuid) to authenticated;

-- A ranking that runs to every house needs room for every house. 200 was
-- the prize ceiling; the position column now carries a rank as well.
alter table results drop constraint if exists results_position_range;
alter table results add constraint results_position_range
  check (position between 1 and 2000);


-- ---------------------------------------------------------------------
-- D76 — the marks are not the public's
--
-- Both halves have to go: the policy that let anon select the rows, and
-- the column grant underneath it. A policy alone would still leave the
-- grant in place for any future policy to re-expose.
-- ---------------------------------------------------------------------

drop policy if exists rangoli_public on rangoli_scores;
revoke select on rangoli_scores from anon;

drop function if exists rangoli_marks_public(uuid);


-- ---------------------------------------------------------------------
-- The admin, on the other hand, should see exactly what was given
-- before they read a name out loud.
--
-- One row per house per team, in standing order, with the average
-- beside it. Nothing here is readable until every team has submitted -
-- rangoli_standings already refuses before then, and this is built on
-- it.
-- ---------------------------------------------------------------------

create or replace function rangoli_breakdown(p_event_id uuid)
returns table (
  house_id   uuid,
  house_no   text,
  owner_name text,
  place      bigint,
  average    numeric,
  team_id    uuid,
  team_name  text,
  mark       int
)
language plpgsql security definer set search_path = public as $$
begin
  if not (is_admin() and is_active_user()) then
    raise exception 'Only an admin can read the marks behind a result.';
  end if;

  return query
    select s.house_id, s.house_no, s.owner_name, s.place, s.average,
           t.id, t.name, sc.mark
      from rangoli_standings(p_event_id) s
      join judge_teams t on t.event_id = p_event_id
      left join rangoli_scores sc
             on sc.house_id = s.house_id and sc.judge_team_id = t.id
     order by s.place, t.name;
end $$;

revoke execute on function rangoli_breakdown(uuid) from public, anon;
grant execute on function rangoli_breakdown(uuid) to authenticated;
