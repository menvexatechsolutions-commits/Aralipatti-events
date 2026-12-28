-- =====================================================================
-- D106 - marks out of ten, fifty or a hundred
--
-- A hundred was baked into the column, the stepper, the quick buttons
-- and the words on the judge's screen. Out of a hundred is what the
-- paper sheet has always said, but it is not the only thing a judge
-- team might want, and it is not the software's business to insist.
--
-- The scale belongs to the competition, so it is chosen once when the
-- rangoli is created and every team marks the same way.
--
-- The guard that matters: it cannot be changed once a single mark has
-- been given. A 90 recorded out of a hundred becomes nonsense the
-- moment the scale says ten, and no screen could tell the difference
-- afterwards - the number is just a number in the row. So the database
-- refuses, and says why.
-- =====================================================================

alter table competitions
  add column if not exists mark_out_of int not null default 100;

alter table competitions
  drop constraint if exists competitions_mark_scale;
alter table competitions
  add constraint competitions_mark_scale
  check (mark_out_of in (10, 50, 100));


-- ---------------------------------------------------------------------
-- The mark has to fit the scale
--
-- The old column check allowed 0..100 whatever the competition said.
-- It stays, because it is cheap and it catches nonsense early, but the
-- real test is against this event's judged competition.
--
-- A house that put out no kolam is not a mark of any kind: it is
-- recorded on the house row as 'did_not_enter', and this table's mark
-- column is NOT NULL, so nothing here needs to stand for it.
-- ---------------------------------------------------------------------
create or replace function rangoli_mark_fits_scale()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_scale int;
begin
  if new.mark is null then
    return new;
  end if;

  select c.mark_out_of into v_scale
    from judge_teams t
    join competitions c
      on c.event_id = t.event_id and c.type = 'judged'
   where t.id = new.judge_team_id
   limit 1;

  if v_scale is null then
    return new;
  end if;

  if new.mark < 0 or new.mark > v_scale then
    raise exception 'This competition is marked out of %, so % cannot be given.',
      v_scale, new.mark;
  end if;

  return new;
end $$;

drop trigger if exists rangoli_scores_fit_scale on rangoli_scores;
create trigger rangoli_scores_fit_scale
  before insert or update on rangoli_scores
  for each row execute function rangoli_mark_fits_scale();


-- ---------------------------------------------------------------------
-- The scale cannot move under a mark that has been given
-- ---------------------------------------------------------------------
create or replace function competitions_scale_is_settled()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_marks bigint;
begin
  if new.mark_out_of = old.mark_out_of then
    return new;
  end if;

  select count(*) into v_marks
    from rangoli_scores s
    join judge_teams t on t.id = s.judge_team_id
   where t.event_id = new.event_id;

  if v_marks > 0 then
    raise exception
      'A judge team has already given % mark(s) out of %. Changing the scale now would turn every one of them into a different number.',
      v_marks, old.mark_out_of;
  end if;

  return new;
end $$;

drop trigger if exists competitions_scale_settled on competitions;
create trigger competitions_scale_settled
  before update on competitions
  for each row when (new.type = 'judged')
  execute function competitions_scale_is_settled();


-- ---------------------------------------------------------------------
-- How many marks have been given
--
-- The form needs to know whether the scale is still open, and an admin
-- cannot read the marks table until every team has finished - which is
-- right, and which means a plain count comes back as zero while marking
-- is going on, exactly when the lock matters most. The screen would
-- offer a choice the database then refuses.
--
-- So: a count and nothing else. No house, no team, no mark.
-- ---------------------------------------------------------------------
create or replace function rangoli_marks_given(p_event_id uuid)
returns bigint
language sql stable security definer set search_path = public as $$
  select count(*)
    from rangoli_scores s
    join judge_teams t on t.id = s.judge_team_id
   where t.event_id = p_event_id
     and is_admin() and is_active_user()
$$;

revoke execute on function rangoli_marks_given(uuid) from public, anon;
grant execute on function rangoli_marks_given(uuid) to authenticated;
