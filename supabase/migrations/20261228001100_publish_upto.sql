-- =====================================================================
-- D105 - how far down the list goes public
--
-- Publishing used to be all or nothing: every house that was marked
-- went up, ranked, with a line drawn where the big prizes stopped.
--
-- That is right for a year with forty kolams and a prize for half of
-- them. It is not right for every year. The admin may want only the top
-- few on the public page on the day, and the rest later, or not at all.
-- The number is not known until the morning, when the prizes have been
-- counted, so it cannot be a setting decided in December.
--
-- So publish now takes a cut-off. Null means the whole list, which is
-- what the button has always done. A number means places one to that
-- number and no further.
--
-- What it does NOT do is hide a house that is already public. Once a
-- name has been up on the page, taking it down is a withdrawal, with a
-- reason, through the screen built for it (D83). Publishing a shorter
-- list a second time adds nothing and removes nothing.
-- =====================================================================

drop function if exists rangoli_publish(uuid);

create or replace function rangoli_publish(p_event_id uuid, p_upto int default null)
returns table (written int, places int)
language plpgsql security definer set search_path = public as $$
declare
  v_comp    competitions%rowtype;
  v_actor   uuid := auth.uid();
  v_written int := 0;
begin
  if not (is_admin() and is_active_user()) then
    raise exception 'Only an admin can publish the rangoli result.';
  end if;

  if p_upto is not null and p_upto < 1 then
    raise exception 'The list has to reach at least first place.';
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

  delete from results
   where competition_id = v_comp.id
     and status <> 'published';

  insert into results (competition_id, position, house_id, score,
                       status, recorded_by, approved_by, approved_at)
  select v_comp.id, s.place::int, s.house_id, s.average,
         'published', v_actor, v_actor, now()
    from rangoli_standings(p_event_id) s
   where (p_upto is null or s.place <= p_upto)
     and not exists (
       select 1 from results r
        where r.competition_id = v_comp.id
          and r.house_id = s.house_id
          and r.status = 'published'
     );

  get diagnostics v_written = row_count;

  return query select v_written, v_comp.max_prize_places;
end $$;

revoke execute on function rangoli_publish(uuid, int) from public, anon;
grant execute on function rangoli_publish(uuid, int) to authenticated;
