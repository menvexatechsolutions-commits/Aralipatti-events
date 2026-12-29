-- =====================================================================
-- D110 - the lowest mark is one, not nought
--
-- The judges do not give nought for a poor kolam. They give it a low
-- mark - a three, a four - and the house stays in the competition.
-- Nought was only ever reachable by a slip of the thumb, and since
-- D108 a mark is final the moment it is saved, so that slip would
-- stand until the admin undid it with a reason.
--
-- A nought also does real harm on the day: the house is published at
-- the bottom of the list with 0.00 beside the family's name, and it
-- collects a participation gift it never earned, because the gift list
-- is everybody below the prize places.
--
-- A bare doorstep is not a nought either - it is houses.status =
-- 'did_not_enter' (D22), which keeps the house off the public list
-- altogether and off the other teams' walking list. So nought now
-- means nothing at all, and the box refuses it.
--
-- Checked before writing this: no mark of nought exists in the
-- database, and no test writes one, so the constraint tightens
-- without touching a single row.
-- =====================================================================

alter table rangoli_scores drop constraint if exists rangoli_mark_range;

alter table rangoli_scores
  add constraint rangoli_mark_range check (mark >= 1 and mark <= 100);

comment on constraint rangoli_mark_range on rangoli_scores is
  'D110: one is the lowest mark. A house that put out no kolam is houses.status = did_not_enter, not a nought.';


-- The admin's correction has the same floor. Without this it would hit
-- the constraint and throw the raw database message at them. Everything
-- else about the function is exactly as D108 wrote it; only the floor
-- and the one new message are different.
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

  if p_mark = 0 then
    raise exception 'Nought is not a mark. A house that put out no kolam is taken out of the competition instead.';
  end if;

  if p_mark < 1 or p_mark > coalesce(v_scale, 100) then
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
