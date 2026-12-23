-- =====================================================================
-- D57, D58 — the rangoli standings become the prize list
--
-- The averages were being worked out and shown to the admin, and then
-- they stopped. Nothing turned them into results, so rangoli would never
-- have appeared on the public page at all, and the prize list printed for
-- the prize-giving had no rangoli on it.
--
-- Two changes.
--
-- D57: the prize-place ceiling was ten. Rangoli gives prizes to the top
-- fifty of a hundred and fifty houses, so ten was a limit invented for
-- running races and applied to everything. Two hundred now.
--
-- D58: one button sends the top N houses to the approval queue as
-- ordinary results. They go in as `pending_approval`, not published,
-- because D12 says nothing is public until an admin approves it and
-- there is no reason rangoli should be the exception. Re-running
-- replaces whatever is still waiting and leaves anything already
-- approved alone.
--
-- Re-runnable.
-- =====================================================================

alter table competitions drop constraint if exists competitions_places_range;
alter table competitions add constraint competitions_places_range
  check (max_prize_places between 1 and 200);


-- ---------------------------------------------------------------------
-- Send the top N to the approval queue
--
-- SECURITY DEFINER, because it reads rangoli_scores, which a policy keeps
-- from everybody but the judge team that wrote each mark. The admin check
-- is the first thing it does.
-- ---------------------------------------------------------------------

create or replace function rangoli_publish(p_event_id uuid)
returns table (written int, places int)
language plpgsql security definer set search_path = public as $$
declare
  v_comp    competitions%rowtype;
  v_actor   uuid := auth.uid();
  v_written int := 0;
begin
  if not (is_admin() and is_active_user()) then
    raise exception 'Only an admin can send the rangoli result to the queue.';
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

  -- Anything still waiting is replaced. Anything already approved is not
  -- touched: changing a published winner needs a reason, and that is a
  -- decision for a person, not for this function.
  delete from results
   where competition_id = v_comp.id
     and status <> 'published';

  insert into results (competition_id, position, house_id, status, recorded_by)
  select v_comp.id, s.place::int, s.house_id, 'pending_approval', v_actor
    from rangoli_standings(p_event_id) s
   where s.place <= v_comp.max_prize_places
     -- A house already published at some place is left where it is.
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


-- ---------------------------------------------------------------------
-- Who gets the small gift
--
-- Every house that made a kolam and is not among the prize winners. The
-- gift is for taking part, so a house with marks from only two of the
-- four teams is still on it: it entered, and that is the whole test.
--
-- This is a list to read from while handing gifts out, not a result, so
-- it is never written into `results` and never appears on the public
-- page.
-- ---------------------------------------------------------------------

create or replace function rangoli_gift_list(p_event_id uuid)
returns table (house_id uuid, house_no text, owner_name text,
               average numeric, teams_counted bigint, place bigint)
language plpgsql security definer set search_path = public as $$
declare
  v_places int;
begin
  if not (is_admin() and is_active_user()) then
    raise exception 'Only an admin can read the gift list.';
  end if;

  select c.max_prize_places into v_places
    from competitions c
   where c.event_id = p_event_id and c.type = 'judged'
   limit 1;

  return query
    select s.house_id, s.house_no, s.owner_name, s.average, s.teams_counted, s.place
      from rangoli_standings(p_event_id) s
     where s.place > coalesce(v_places, 0)
     order by s.place;
end $$;

revoke execute on function rangoli_gift_list(uuid) from public, anon;
grant execute on function rangoli_gift_list(uuid) to authenticated;
