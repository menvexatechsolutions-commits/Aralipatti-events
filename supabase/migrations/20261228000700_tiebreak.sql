-- =====================================================================
-- D84 — ties are the admin's to settle, on the morning, in front of the
--       standings
--
-- Two houses on the same average both came out "1st" and there was no
-- 2nd. The admin was warned and given nothing to do about it, which is
-- the worst of both: told there is a problem, while a crowd waits.
--
-- There are three honest answers and the admin picks one per tie:
--
--   share it, and the house below is 3rd      - three houses placed
--   share it, and the house below is 2nd      - the numbers never skip
--   split it, and say which house is first    - somebody decides
--
-- Nothing is decided for them. The first two are a numbering style for
-- the whole list, because 1,1,3 in one place and 1,1,2 in another is not
-- a list anybody can read. The third is per house: an order the admin
-- types among the houses that are level.
--
-- A tiebreak is a decision, so it is audited like one. Clearing it puts
-- the houses back level.
--
-- Re-runnable.
-- =====================================================================

-- Null means "level with anyone else on the same average". A number
-- means the admin has placed this house within that group.
alter table houses add column if not exists tiebreak int;

alter table houses drop constraint if exists houses_tiebreak_range;
alter table houses add constraint houses_tiebreak_range
  check (tiebreak is null or tiebreak between 1 and 99);

comment on column houses.tiebreak is
  'Set by an admin to order houses that share an average. Null means level.';

grant update (tiebreak) on houses to authenticated;

-- How the numbers run when a place is shared. Two settings values:
--   'skip'  1, 1, 3   - the usual prize-list reading
--   'dense' 1, 1, 2   - the numbers never skip
insert into settings (key, value) values ('rangoli_tie_numbering', '"skip"')
on conflict (key) do nothing;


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
    select rangoli_all_submitted(p_event_id) and is_admin() as ok
  ),
  style as (
    select coalesce(value #>> '{}', 'skip') as mode from settings
     where key = 'rangoli_tie_numbering'
  ),
  scored as (
    select h.id, h.house_no, h.owner_name, h.tiebreak,
           round(avg(s.mark)::numeric, 2) as average,
           count(s.id) as teams_counted
      from houses h
      join rangoli_scores s on s.house_id = h.id
     where h.event_id = p_event_id
       and h.status <> 'did_not_enter'        -- D22: no kolam is not a zero
     group by h.id, h.house_no, h.owner_name, h.tiebreak
  ),
  ordered as (
    -- Two houses are level only when they share an average AND neither
    -- has been placed by hand. Giving one of them a tiebreak is what
    -- splits them; coalescing to 0 keeps untouched houses together.
    select s.*,
           rank()       over (order by s.average desc, coalesce(s.tiebreak, 0)) as skip_place,
           dense_rank() over (order by s.average desc, coalesce(s.tiebreak, 0)) as dense_place
      from scored s
  )
  select o.id, o.house_no, o.owner_name, o.average, o.teams_counted,
         case when (select mode from style) = 'dense' then o.dense_place else o.skip_place end
    from ordered o, allowed a
   where a.ok
   order by o.average desc, coalesce(o.tiebreak, 0), o.owner_name;
$$;

revoke all on function rangoli_standings(uuid) from public, anon;
grant execute on function rangoli_standings(uuid) to authenticated;


/**
 * The houses that are level with each other, and how they are placed.
 *
 * Returned whether or not the tie reaches a prize place, because a tie
 * at 11th still has to be read out in some order.
 */
create or replace function rangoli_tied_houses(p_event_id uuid)
returns table (
  place      bigint,
  house_id   uuid,
  house_no   text,
  owner_name text,
  average    numeric,
  tiebreak   int
)
language plpgsql security definer set search_path = public as $$
begin
  if not (is_admin() and is_active_user()) then
    raise exception 'Only an admin can read the standings.';
  end if;

  return query
    with s as (select * from rangoli_standings(p_event_id))
    select s.place, s.house_id, s.house_no, s.owner_name, s.average, h.tiebreak
      from s join houses h on h.id = s.house_id
     where s.average in (
             -- An average more than one house holds is a tie, settled or
             -- not: a settled one still has to be shown so it can be
             -- changed back. Aliased, because the function's own OUT
             -- parameter is also called `average`.
             select t.average from s t group by t.average having count(*) > 1
           )
     order by s.place, coalesce(h.tiebreak, 0), s.owner_name;
end $$;

revoke execute on function rangoli_tied_houses(uuid) from public, anon;
grant execute on function rangoli_tied_houses(uuid) to authenticated;


/**
 * Settling a tie: an order among houses that share an average.
 *
 * Pass the house ids in the order they should be read out. Passing an
 * empty list puts that group back to level.
 */
create or replace function rangoli_set_tiebreak(p_houses uuid[])
returns int
language plpgsql security definer set search_path = public as $$
declare
  v_id   uuid;
  v_n    int := 0;
  v_was  jsonb;
begin
  if not (is_admin() and is_active_user()) then
    raise exception 'Only an admin can settle a tie.';
  end if;

  if array_length(p_houses, 1) is null then
    return 0;
  end if;

  foreach v_id in array p_houses loop
    v_n := v_n + 1;

    select to_jsonb(h) into v_was from houses h where h.id = v_id;
    if v_was is null then
      raise exception 'No such house.';
    end if;

    update houses set tiebreak = v_n where id = v_id;

    insert into audit_log (entity, entity_id, action, before, after, actor_id, reason)
    values ('houses', v_id, 'tiebreak', v_was,
            to_jsonb((select h from houses h where h.id = v_id)),
            auth.uid(), 'placed ' || v_n || ' among houses on the same average');
  end loop;

  return v_n;
end $$;

revoke execute on function rangoli_set_tiebreak(uuid[]) from public, anon;
grant execute on function rangoli_set_tiebreak(uuid[]) to authenticated;


/** Putting a group back to level. */
create or replace function rangoli_clear_tiebreak(p_houses uuid[])
returns int
language plpgsql security definer set search_path = public as $$
declare v_n int;
begin
  if not (is_admin() and is_active_user()) then
    raise exception 'Only an admin can settle a tie.';
  end if;

  update houses set tiebreak = null where id = any(p_houses);
  get diagnostics v_n = row_count;

  insert into audit_log (entity, entity_id, action, before, after, actor_id, reason)
  select 'houses', id, 'tiebreak', null, null, auth.uid(), 'put back level with the others'
    from unnest(p_houses) as id;

  return v_n;
end $$;

revoke execute on function rangoli_clear_tiebreak(uuid[]) from public, anon;
grant execute on function rangoli_clear_tiebreak(uuid[]) to authenticated;


/** Which way the numbers run when a place is shared: 'skip' or 'dense'. */
create or replace function rangoli_set_tie_numbering(p_mode text)
returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not (is_admin() and is_active_user()) then
    raise exception 'Only an admin can change the numbering.';
  end if;

  if p_mode not in ('skip', 'dense') then
    raise exception 'The numbering is skip or dense.';
  end if;

  insert into settings (key, value) values ('rangoli_tie_numbering', to_jsonb(p_mode))
  on conflict (key) do update set value = excluded.value;

  return true;
end $$;

revoke execute on function rangoli_set_tie_numbering(text) from public, anon;
grant execute on function rangoli_set_tie_numbering(text) to authenticated;
