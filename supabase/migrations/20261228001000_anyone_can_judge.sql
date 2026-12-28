-- =====================================================================
-- D102 - a judge team is a sheet and a pen, not a rank.
--
-- Three or four teams walk the village on the morning of the 15th, and
-- who walks with them is whoever is free: the man who runs the rope
-- pulling at two o'clock, the admin, a neighbour. Until now the database
-- said a person was either a judge or something else, so putting the
-- rope-pulling organiser on a kolam team meant taking his own screen
-- away from him. That is not a rule about kolams, it is an accident of
-- how roles were first written down.
--
-- Two lines change.
--
-- current_judge_team() is the single gate every judge policy goes
-- through - houses_judge_add, houses_judge_fix, judge_teams_read_own,
-- judge_teams_submit, and all three rangoli_scores policies ask it and
-- nothing else. It stops asking what somebody's role is and asks only
-- which team they are on. Everything those policies guarantee is
-- unchanged: a team still sees only its own marks, still cannot read
-- another team's, and the averages still stay shut until every team has
-- pressed finish.
--
-- profiles_judge_team_shape said role = 'judge' exactly when there is a
-- team. The half of that worth keeping is that a judge is never left
-- without a team, because a judge with no team can sign in and do
-- nothing at all. The other half - that nobody else may have one - is
-- what is being dropped.
--
-- What this gives up, said plainly: an admin on a team can mark houses
-- and later approve the result those marks produced. In a village with
-- ten helpers that is the arrangement whether the software admits it or
-- not, and every mark is still written down against the team that gave
-- it, visible to the admin in the breakdown and never to the public.
-- =====================================================================

create or replace function current_judge_team() returns uuid
language sql stable security definer set search_path = public as $$
  select judge_team_id from profiles
  where id = auth.uid() and is_active
$$;

alter table profiles drop constraint if exists profiles_judge_team_shape;

alter table profiles add constraint profiles_judge_team_shape
  check (role <> 'judge' or judge_team_id is not null);
