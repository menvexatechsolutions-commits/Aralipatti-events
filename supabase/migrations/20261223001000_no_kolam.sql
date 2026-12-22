-- =====================================================================
-- D22: a house with no kolam did not enter. It is never a zero.
--
-- A zero would drag the house's average down as though it had made a bad
-- kolam. "Did not enter" takes it out of the ranking instead.
--
-- Who may say so. A judge standing at the gate is the person who knows,
-- so a judge may set it — but only while no team has marked the house.
-- Once a team has given it a mark, saying "no kolam" would quietly delete
-- that team's work, so from then on it is the admin's call.
--
-- And a mark always wins. If one team says no kolam and another then
-- marks the house, the mark is positive evidence the kolam exists, so the
-- house comes back into the ranking. That is a trigger rather than a line
-- in a screen, because it has to hold however the mark arrives.
--
-- Re-runnable.
-- =====================================================================

drop policy if exists houses_judge_no_kolam on houses;

create policy houses_judge_no_kolam on houses
  for update to authenticated
  using (
    current_judge_team() is not null
    and not exists (select 1 from rangoli_scores s where s.house_id = houses.id)
  )
  with check (
    current_judge_team() is not null
    and status in ('entered', 'did_not_enter')
  );


create or replace function house_marked_means_entered()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update houses
     set status = 'entered'
   where id = new.house_id
     and status = 'did_not_enter';
  return new;
end;
$$;

drop trigger if exists rangoli_scores_mark_entered on rangoli_scores;
create trigger rangoli_scores_mark_entered
  after insert or update of mark on rangoli_scores
  for each row execute function house_marked_means_entered();
