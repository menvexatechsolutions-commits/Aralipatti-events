-- =====================================================================
-- D81, D82 — who may change a house, and what happens when one is
--            deleted
--
-- D81  A judge may correct a house they are standing in front of, while
--      no team has marked it. A judge who mistypes a name at a gate and
--      notices ten seconds later had to ring the admin, on the one
--      morning the admin is busiest. The moment any mark lands the house
--      locks and only the admin can change it, because from then on it
--      belongs to every team rather than to whoever typed it first.
--
--      This was half true already, and by accident. The policy was named
--      houses_judge_no_kolam and read as though it only let a judge say
--      "no kolam here", but a policy cannot restrict columns and the
--      UPDATE grant is table-wide. So a judge could already rename an
--      unmarked house - and move it to another event, which nobody
--      intended. A trigger now says what may change, so the rule is
--      written down rather than implied.
--
-- D82  Deleting a house no longer takes its marks with it, silently.
--      rangoli_scores.house_id was `on delete cascade`, so an admin
--      tidying a duplicate could wipe three teams' work on the real
--      house - and the app's own error message claimed the delete had
--      been refused. It is refused now, with a sentence that says what
--      is in the way, and the foreign key is `restrict` underneath so
--      the refusal does not depend on the trigger being there.
--
-- Re-runnable.
-- =====================================================================


-- ---------------------------------------------------------------------
-- D81 — what a judge may change about a house
-- ---------------------------------------------------------------------

-- Has ANY team marked this house?
--
-- SECURITY DEFINER, and that is the whole point. The policy this
-- replaces asked the question inline:
--
--     not exists (select 1 from rangoli_scores where house_id = ...)
--
-- A policy body runs with the caller's privileges, and a judge may read
-- only their own team's marks. So to team A, a house team B had already
-- marked looked untouched, and the rule "only while nobody has marked
-- it" quietly meant "only while MY team has not marked it". That let a
-- judge call a house empty - or now rename it - after another team had
-- scored it, which is the one thing the rule exists to prevent.
create or replace function house_is_unmarked(p_house_id uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from rangoli_scores where house_id = p_house_id);
$$;

revoke execute on function house_is_unmarked(uuid) from public, anon;
grant execute on function house_is_unmarked(uuid) to authenticated;

drop policy if exists houses_judge_no_kolam on houses;
drop policy if exists houses_judge_fix on houses;

-- Renamed, because it is no longer only about the kolam.
create policy houses_judge_fix on houses
  for update to authenticated
  using (
    -- Only while the team is still out (D73): a team that has sent its
    -- marks has finished with the list.
    current_judge_team_open()
    and house_is_unmarked(houses.id)
  )
  with check (
    current_judge_team_open()
    and status in ('entered', 'did_not_enter')
  );


create or replace function house_judge_change_shape()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- The admin owns the list and may change anything on it.
  if is_admin() then
    return new;
  end if;

  if current_judge_team() is null then
    return new;                       -- not a judge; the policies decide
  end if;

  -- A house belongs to the event it was found in. Moving it would take
  -- it out of one average and drop it into another.
  if new.event_id is distinct from old.event_id then
    raise exception 'A house cannot be moved to another event.'
      using errcode = 'check_violation';
  end if;

  if new.id is distinct from old.id then
    raise exception 'A house keeps the identity it was given.'
      using errcode = 'check_violation';
  end if;

  -- Deliberately NOT repeating the policy's "has anybody marked it"
  -- rule here. The first attempt did, and broke saving a mark: marking
  -- a house that was called empty sets its status back to 'entered'
  -- through a SECURITY DEFINER trigger, which a row trigger cannot tell
  -- apart from a judge editing the row. It raised on the app's own
  -- housekeeping.
  --
  -- The policy enforces that rule, and enforces it correctly - a judge
  -- updating a marked house changes no rows. The screen checks the count
  -- and says so, which is a better answer than an exception anyway.
  -- What is left here is the one thing a policy cannot express, because
  -- a policy cannot restrict columns.

  return new;
end $$;

drop trigger if exists houses_judge_shape on houses;
create trigger houses_judge_shape
  before update on houses
  for each row execute function house_judge_change_shape();


-- ---------------------------------------------------------------------
-- D82 — deleting a house does not delete anybody's work
-- ---------------------------------------------------------------------

-- The foreign key first, so the guarantee does not rest on a trigger.
alter table rangoli_scores drop constraint if exists rangoli_scores_house_id_fkey;
alter table rangoli_scores add constraint rangoli_scores_house_id_fkey
  foreign key (house_id) references houses (id) on delete restrict;

-- And a sentence an admin can act on, rather than a constraint name.
create or replace function house_safe_delete()
returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_marks  int;
  v_teams  int;
  v_places int;
begin
  select count(*), count(distinct judge_team_id)
    into v_marks, v_teams
    from rangoli_scores where house_id = old.id;

  if v_marks > 0 then
    raise exception
      '% has % mark(s) from % judge team(s). Deleting it would delete their work. Correct the name instead.',
      old.owner_name, v_marks, v_teams
      using errcode = 'check_violation';
  end if;

  select count(*) into v_places from results where house_id = old.id;
  if v_places > 0 then
    raise exception
      '% is in the published result. Withdraw the result first, then remove the house.',
      old.owner_name
      using errcode = 'check_violation';
  end if;

  return old;
end $$;

drop trigger if exists houses_safe_delete on houses;
create trigger houses_safe_delete
  before delete on houses
  for each row execute function house_safe_delete();
