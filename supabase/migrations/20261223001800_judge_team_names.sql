-- =====================================================================
-- D66 — a judge needs the other teams' names to read the tick boxes
--
-- `judge_teams_read_own` lets a judge see one row: their own. That is
-- right for the row, which carries `submitted_at` — whether another team
-- has finished is the admin's business, not a judge's.
--
-- But the tick boxes on the house list are "team B ✓, you ☐", and that
-- needs team B's name. Without it the list drew one chip, the team's
-- own, and the whole point of the row was lost: team A marked a house
-- and team B could not see it had.
--
-- So: a narrow window giving id and name and nothing else. The names are
-- already readable by an anonymous visitor (`judge_teams_read_public`),
-- so this gives a judge strictly less than a stranger with the link
-- already has — it exists only because the row policy, correctly, hides
-- the rest of the row.
--
-- Re-runnable.
-- =====================================================================

create or replace function rangoli_teams(p_event_id uuid)
returns table (id uuid, name text)
language sql stable security definer set search_path = public as $$
  select t.id, t.name
    from judge_teams t
   where t.event_id = p_event_id
     and is_active_user()
   order by t.name
$$;

revoke execute on function rangoli_teams(uuid) from public, anon;
grant execute on function rangoli_teams(uuid) to authenticated;
