-- =====================================================================
-- D78 — closing the hole D76 only half closed
--
-- D76 took the marks away from the public. Running the stranger-account
-- test afterwards, with every judge team submitted for the first time,
-- showed the other half of the door standing open:
--
--   create policy rangoli_after_submit on rangoli_scores
--     for select to authenticated
--     using (rangoli_marks_unlocked(house_id));
--
-- `to authenticated` means any signed-in account. It never asked who. An
-- account that signed itself up and was granted nothing - no profile, no
-- role, no team - could read every judge team's mark for every house,
-- the moment the last team pressed send. The same was true of
-- `rangoli_standings`, which was granted to authenticated and checked
-- nothing inside.
--
-- Both now ask for an admin. A judge still reads their own team's marks,
-- through the policy that was always there for exactly that. The
-- functions built on the standings - publish, gift list, breakdown -
-- each demand an admin before they call it, so none of them change.
--
-- The test only passed before because no team had ever submitted on this
-- database. A check that passes because the window happens to be shut is
-- not a check.
--
-- Re-runnable.
-- =====================================================================

drop policy if exists rangoli_after_submit on rangoli_scores;
create policy rangoli_after_submit on rangoli_scores for select to authenticated
  using (rangoli_marks_unlocked(house_id) and is_admin());


create or replace function rangoli_standings(p_event_id uuid)
returns table (
  house_id      uuid,
  house_no      text,
  owner_name    text,
  average       numeric,
  teams_counted bigint,
  place         bigint
)
language sql stable security definer set search_path = public as $$
  with allowed as (
    -- Two conditions, and both must hold: every team has finished (D26),
    -- and the person asking is an admin (D78).
    select rangoli_all_submitted(p_event_id) and is_admin() as ok
  ),
  scored as (
    select h.id, h.house_no, h.owner_name,
           round(avg(s.mark)::numeric, 2) as average,
           count(s.id) as teams_counted
      from houses h
      join rangoli_scores s on s.house_id = h.id
     where h.event_id = p_event_id
       and h.status <> 'did_not_enter'        -- D22: no kolam is not a zero
     group by h.id, h.house_no, h.owner_name
  )
  select s.id, s.house_no, s.owner_name, s.average, s.teams_counted,
         rank() over (order by s.average desc)
    from scored s, allowed a
   where a.ok
   order by s.average desc, s.owner_name;
$$;

revoke all on function rangoli_standings(uuid) from public, anon;
grant execute on function rangoli_standings(uuid) to authenticated;
