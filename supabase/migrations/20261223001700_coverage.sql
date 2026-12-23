-- =====================================================================
-- D63 — which teams have been to a house, never what they gave it
--
-- A judge team walking the village needs to know two things about a
-- house somebody else added: have I marked it, and who else has. The
-- first they already had. The second is what turns a shared list into a
-- plan: "team B has been here, we have not" is the whole of it.
--
-- What they must still not see is the mark. That is D2, and it is the
-- reason the averages mean anything. So this returns a pair of ids and
-- nothing else — no mark column exists in the result for anybody to
-- read, by accident or on purpose.
--
-- SECURITY DEFINER because rangoli_scores is kept, by policy, to the
-- team that wrote each row. That policy stays exactly as it is; this
-- function is a narrow window through it, carrying no marks.
--
-- Re-runnable.
-- =====================================================================

create or replace function rangoli_coverage(p_event_id uuid)
returns table (house_id uuid, judge_team_id uuid)
language sql stable security definer set search_path = public as $$
  select s.house_id, s.judge_team_id
    from rangoli_scores s
    join houses h on h.id = s.house_id
   where h.event_id = p_event_id
     -- Only somebody signed in and still switched on. An anonymous
     -- visitor learns nothing at all, not even who has been where.
     and is_active_user()
$$;

revoke execute on function rangoli_coverage(uuid) from public, anon;
grant execute on function rangoli_coverage(uuid) to authenticated;
