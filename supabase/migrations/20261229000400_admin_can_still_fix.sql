-- =====================================================================
-- D111 - the admin's correction has to work after the teams finish
--
-- Found by the D110 test, not by reading the code. D108 gave the admin
-- rangoli_fix_mark: the one way to put a wrong mark right, with a
-- reason, written to the audit log. But the row it updates is still
-- guarded by rangoli_scores_locked, which refuses any change once that
-- team has pressed Finish.
--
-- So the correction worked only while a team was still marking - and
-- the admin does not see anyone's marks until every team has finished,
-- because that is the whole point of the sealed marking. The one time
-- the admin could use it was the one time they had nothing to look at.
-- On the morning, every correction would have failed with a raw
-- database message naming a team by its uuid.
--
-- The lock stands. It stands aside for exactly one caller: the
-- correction function, which sets a transaction-local flag that only
-- it sets, and only an admin can get through its own door anyway.
-- Nothing else in the database sets that flag, and a judge updating a
-- row directly is still refused by row-level security long before the
-- trigger is reached.
-- =====================================================================

create or replace function rangoli_scores_locked_after_submit()
returns trigger
language plpgsql
as $$
declare
  submitted timestamptz;
  team uuid;
begin
  -- The admin's correction, and nothing else. (D111)
  if coalesce(current_setting('app.admin_fixing_mark', true), '') = 'yes'
     and is_admin() and is_active_user() then
    return coalesce(new, old);
  end if;

  team := coalesce(new.judge_team_id, old.judge_team_id);
  select submitted_at into submitted from judge_teams where id = team;
  if submitted is not null then
    raise exception 'judge team % has already submitted; marks are final', team
      using errcode = 'check_violation';
  end if;
  return coalesce(new, old);
end;
$$;


-- The correction itself, unchanged from D110 but for the two lines
-- that lift the lock and put it back.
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

  -- Stand the lock aside for this one statement, then put it back, so
  -- that nothing later in the same transaction inherits it. (D111)
  perform set_config('app.admin_fixing_mark', 'yes', true);

  update rangoli_scores
     set mark = p_mark
   where house_id = p_house and judge_team_id = p_team;

  perform set_config('app.admin_fixing_mark', 'no', true);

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
