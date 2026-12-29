-- =====================================================================
-- D108 - a mark, once given, is given
--
-- A judge team could change its own mark any time before pressing
-- Finish. That was meant as forgiveness for a mis-tap, but it means a
-- mark is not a record of what was seen at the gate: it is a working
-- figure that can be nudged after walking the rest of the street, or
-- after somebody says what they thought of the kolam at number nine.
--
-- So the mark is written once. The judge screen shows it back, read
-- only, with a line saying who to ring.
--
-- Changing one is the admin's, and it is not a quiet edit: it needs a
-- reason, it is written to the audit trail with the admin's name, and
-- it goes through a function rather than the table, so that correcting
-- one mark never opens a window onto the others. A judge team still
-- cannot see what another team gave, and neither can an admin: the
-- function changes the row it is told about and returns what was
-- there, nothing more.
-- =====================================================================

-- The judge's own hand is off it now.
drop policy if exists rangoli_edit on rangoli_scores;


-- ---------------------------------------------------------------------
-- Correcting one mark
-- ---------------------------------------------------------------------
create or replace function rangoli_fix_mark(
  p_house  uuid,
  p_team   uuid,
  p_mark   int,
  p_reason text
)
returns table (old_mark int, new_mark int, house text, team text)
language plpgsql security definer set search_path = public as $$
declare
  v_old   int;
  v_scale int;
  v_house text;
  v_team  text;
  v_event uuid;
begin
  if not (is_admin() and is_active_user()) then
    raise exception 'Only an admin can change a mark.';
  end if;

  if coalesce(btrim(p_reason), '') = '' then
    raise exception 'Say why the mark is being changed. It goes in the record.';
  end if;

  select t.event_id, t.name into v_event, v_team
    from judge_teams t where t.id = p_team;

  if v_event is null then
    raise exception 'There is no such judge team.';
  end if;

  select h.owner_name into v_house from houses h where h.id = p_house;

  if v_house is null then
    raise exception 'There is no such house.';
  end if;

  select c.mark_out_of into v_scale
    from competitions c
   where c.event_id = v_event and c.type = 'judged'
   limit 1;

  if p_mark < 0 or p_mark > coalesce(v_scale, 100) then
    raise exception 'This competition is marked out of %, so % cannot be given.',
      coalesce(v_scale, 100), p_mark;
  end if;

  select s.mark into v_old
    from rangoli_scores s
   where s.house_id = p_house and s.judge_team_id = p_team;

  if v_old is null then
    raise exception 'That team has not marked that house, so there is nothing to change.';
  end if;

  if v_old = p_mark then
    raise exception 'That is the mark it already has.';
  end if;

  update rangoli_scores
     set mark = p_mark
   where house_id = p_house and judge_team_id = p_team;

  insert into audit_log (actor_id, action, entity, entity_id, before, after, reason)
  values (
    auth.uid(),
    'rangoli_mark_changed',
    'rangoli_scores',
    p_house,
    jsonb_build_object('mark', v_old,  'house', v_house, 'team', v_team, 'team_id', p_team),
    jsonb_build_object('mark', p_mark, 'house', v_house, 'team', v_team, 'team_id', p_team,
                       'out_of', coalesce(v_scale, 100)),
    btrim(p_reason)
  );

  return query select v_old, p_mark, v_house, v_team;
end $$;

revoke execute on function rangoli_fix_mark(uuid, uuid, int, text) from public, anon;
grant execute on function rangoli_fix_mark(uuid, uuid, int, text) to authenticated;


-- ---------------------------------------------------------------------
-- Which houses a team has marked
--
-- So the admin has something to pick from instead of typing a house id
-- off the telephone. Names and ids, never a mark: knowing that Team B
-- has been to a house is already public on the judge's own screen.
-- ---------------------------------------------------------------------
create or replace function rangoli_team_houses(p_team uuid)
returns table (house_id uuid, house_no text, owner_name text, street text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (is_admin() and is_active_user()) then
    raise exception 'Only an admin can see which houses a team has marked.';
  end if;

  return query
    select h.id, h.house_no, h.owner_name, h.street
      from rangoli_scores s
      join houses h on h.id = s.house_id
     where s.judge_team_id = p_team
     order by h.created_at;
end $$;

revoke execute on function rangoli_team_houses(uuid) from public, anon;
grant execute on function rangoli_team_houses(uuid) to authenticated;
