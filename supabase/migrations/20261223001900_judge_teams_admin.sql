-- =====================================================================
-- D67 — the admin decides how many judge teams go out, on the day
--
-- Four teams are seeded. On the morning it may be two, or three: people
-- are ill, people are busy. That number has to be the admin's, because
-- `rangoli_all_submitted` waits for every team on the list, so one team
-- that exists but never walks the village holds the averages shut all
-- day.
--
-- Adding and renaming already worked — `judge_teams_admin` grants the
-- admin everything. Deleting also "worked", and that was the problem:
-- `rangoli_scores.judge_team_id` cascades, so removing a team that had
-- been out would have taken its marks with it, silently, and changed
-- every average it had touched. Nothing would have said so.
--
-- So deletion is guarded. A team that has marked nothing and has nobody
-- signed in to it can go. Anything else is refused with a sentence that
-- says what to do instead.
--
-- Re-runnable.
-- =====================================================================

create or replace function judge_team_safe_delete() returns trigger
language plpgsql set search_path = public as $$
declare
  v_marks int;
  v_who   text;
begin
  select count(*) into v_marks from rangoli_scores where judge_team_id = old.id;

  if v_marks > 0 then
    raise exception
      'This team has already marked % house(s). Removing it would delete those marks and change every average it touched. Leave it in place.',
      v_marks;
  end if;

  select string_agg(full_name, ', ') into v_who
    from profiles where judge_team_id = old.id;

  if v_who is not null then
    raise exception
      'Move % to another team first, or switch the account off. A judge account cannot be left without a team.',
      v_who;
  end if;

  return old;
end $$;

drop trigger if exists judge_teams_safe_delete on judge_teams;
create trigger judge_teams_safe_delete
  before delete on judge_teams
  for each row execute function judge_team_safe_delete();


-- The number of teams changes what the averages mean, so it is logged
-- like everything else that does.
drop trigger if exists audit_judge_teams on judge_teams;
create trigger audit_judge_teams
  after insert or update or delete on judge_teams
  for each row execute function audit_write();


-- ---------------------------------------------------------------------
-- What the admin needs to see before removing one
--
-- Not just "team C" but "team C, 0 houses, nobody signed in" — so the
-- decision is made on what is true rather than on who remembers what.
-- ---------------------------------------------------------------------

create or replace function judge_team_usage(p_event_id uuid)
returns table (
  id           uuid,
  name         text,
  marks        bigint,
  members      text,
  submitted_at timestamptz,
  removable    boolean
)
language sql stable security definer set search_path = public as $$
  select t.id,
         t.name,
         (select count(*) from rangoli_scores s where s.judge_team_id = t.id),
         (select string_agg(p.full_name, ', ') from profiles p where p.judge_team_id = t.id),
         t.submitted_at,
         not exists (select 1 from rangoli_scores s where s.judge_team_id = t.id)
           and not exists (select 1 from profiles p where p.judge_team_id = t.id)
    from judge_teams t
   where t.event_id = p_event_id
     and is_admin() and is_active_user()
   order by t.name
$$;

revoke execute on function judge_team_usage(uuid) from public, anon;
grant execute on function judge_team_usage(uuid) to authenticated;
