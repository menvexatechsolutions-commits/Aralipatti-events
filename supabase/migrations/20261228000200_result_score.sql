-- =====================================================================
-- D77 — a published rangoli place carries the average it was published
--       with
--
-- The whole ranking is public now (D75), and a ranking without numbers
-- invites the question it is meant to answer: why is this house above
-- that one. The average answers it.
--
-- It is stored on the result row rather than computed for the public,
-- because the published list is a record of what the village was shown.
-- A mark corrected afterwards should not quietly rewrite a number
-- somebody read off a poster.
--
-- Null for every other kind of competition: a running race has a first
-- place, not a score.
--
-- Re-runnable.
-- =====================================================================

alter table results add column if not exists score numeric(5,2);

comment on column results.score is
  'The average a judged result was published with. Null for races, team games and draws.';

-- The public sees it. Same column-by-column grant as the rest: adding a
-- column to a table does not add it to anon''s reach by itself, which is
-- the point of granting columns rather than tables.
grant select (score) on results to anon;

-- Publishing fills it in.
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

  insert into results (competition_id, position, house_id, score,
                       status, recorded_by, approved_by, approved_at)
  select v_comp.id, s.place::int, s.house_id, s.average,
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


-- ---------------------------------------------------------------------
-- The place cap is a cut line for rangoli, not a ceiling
--
-- For a race, max_prize_places means "there are three places" and the
-- guard is right: an organiser typing 9 has made a mistake. For the
-- judged competition the published list is the whole ranking (D75), and
-- the cap is where the prizes stop, drawn as a line on the page. So the
-- guard no longer applies there.
--
-- Everything else the trigger checks - a team game won by a team, a
-- judged competition won by a house - is untouched.
-- ---------------------------------------------------------------------

create or replace function results_shape_matches_competition()
returns trigger
language plpgsql
as $$
declare
  comp competitions%rowtype;
begin
  select * into comp from competitions where id = new.competition_id;

  if comp.type <> 'judged' and new.position > comp.max_prize_places then
    raise exception 'place % is beyond the % places allowed for this competition',
      new.position, comp.max_prize_places
      using errcode = 'check_violation';
  end if;

  if comp.type = 'team' and new.team_id is null then
    raise exception 'a team competition must be won by a team'
      using errcode = 'check_violation';
  end if;

  if comp.type = 'judged' and new.house_id is null then
    raise exception 'a judged competition must be won by a house'
      using errcode = 'check_violation';
  end if;

  if comp.type <> 'team' and new.team_id is not null then
    raise exception 'only a team competition may be won by a team'
      using errcode = 'check_violation';
  end if;

  return new;
end $$;
