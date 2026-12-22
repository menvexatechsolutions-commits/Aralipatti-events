-- =====================================================================
-- Rangoli: progress while judging, averages once everyone has finished
--
-- Two functions, and the difference between them is the whole design.
--
-- `rangoli_progress` tells the admin how far each team has got — a count
-- of houses, and whether they have sent theirs. It returns no marks at
-- all, so the admin can chase a slow team without ever being able to say
-- what anyone scored.
--
-- `rangoli_standings` returns the averages, and returns nothing until the
-- last team has pressed finish-and-submit. Both functions are SECURITY
-- DEFINER, so that rule lives here rather than in a screen that could be
-- rewritten.
--
-- D30: a house is averaged over the teams that marked it, not only over
-- houses every team reached. The count of teams is returned beside the
-- average, so a house judged by three of four is never silently compared
-- with one judged by all four.
--
-- Re-runnable.
-- =====================================================================

create or replace function rangoli_progress(p_event_id uuid)
returns table (
  team_id      uuid,
  team_name    text,
  marked       bigint,
  submitted_at timestamptz
)
language sql stable security definer set search_path = public as $$
  select t.id, t.name, count(s.id), t.submitted_at
    from judge_teams t
    left join rangoli_scores s on s.judge_team_id = t.id
   where t.event_id = p_event_id
     and is_admin()
   group by t.id, t.name, t.submitted_at
   order by t.name;
$$;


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
    select rangoli_all_submitted(p_event_id) as ok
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


-- Ties that reach a prize place. Shown only after every team has
-- submitted (D26), so the flag can never leak a standing early.
create or replace function rangoli_ties(p_event_id uuid, p_places int)
returns table (place bigint, houses bigint, average numeric)
language sql stable security definer set search_path = public as $$
  select place, count(*), max(average)
    from rangoli_standings(p_event_id)
   where place <= p_places
   group by place
  having count(*) > 1
   order by place;
$$;

grant execute on function rangoli_progress(uuid), rangoli_standings(uuid),
                         rangoli_ties(uuid, int) to authenticated;
revoke all on function rangoli_progress(uuid) from anon, public;
