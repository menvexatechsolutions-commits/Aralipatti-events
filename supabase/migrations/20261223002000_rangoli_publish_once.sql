-- =====================================================================
-- D69 — publishing the rangoli result is one action, not two
--
-- It was two: send the top N to the approval queue, then walk to the
-- approval screen and approve them. The same person did both, minutes
-- apart, with a crowd waiting.
--
-- The approval queue exists because an organiser records a winner and an
-- admin checks it before the village sees it (D12). Rangoli has no
-- organiser in the middle: the admin presses the button, standing in
-- front of the standings, with the tie warnings on the same screen. The
-- press *is* the check. Making them confirm it again on a screen that
-- shows less than the one they were already on was not a second pair of
-- eyes, it was a second walk.
--
-- So these go straight to published, with the admin's own id against
-- them, and the screen asks "are you sure" first with the names on it.
-- D12 is satisfied by an admin deciding, which is what happens.
--
-- Anything already published is left exactly where it is: correcting a
-- published winner needs a reason, and that is a decision for a person,
-- not for this function.
--
-- Re-runnable.
-- =====================================================================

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

  -- Anything still waiting from an earlier press is replaced. Anything
  -- already published is not touched.
  delete from results
   where competition_id = v_comp.id
     and status <> 'published';

  insert into results (competition_id, position, house_id,
                       status, recorded_by, approved_by, approved_at)
  select v_comp.id, s.place::int, s.house_id,
         'published', v_actor, v_actor, now()
    from rangoli_standings(p_event_id) s
   where s.place <= v_comp.max_prize_places
     and not exists (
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
