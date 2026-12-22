-- =====================================================================
-- D29–D31: judges build the house list as they walk
--
-- The original design assumed somebody typed every house in before the
-- event. That is not how it works: judges walk the streets, find a kolam,
-- ask whose house it is, and mark it there and then.
--
-- The danger that creates is a silent one. If each team keeps its own
-- list, team A's "Murugan, 12" and team B's "Muruganandham" become two
-- houses, and the average is then taken over a house nobody judged twice.
-- So there is one shared list, live, and the first team to reach a house
-- adds it; the rest find it already there.
--
-- Re-runnable.
-- =====================================================================

-- D31: some houses have a door number, some do not. Postgres lets many
-- rows hold NULL in a unique column, so numbered houses are still kept
-- unique by number while unnumbered ones simply coexist. Where there is no
-- number, the app warns a judge when a similar name is already on the list
-- — a warning, not a refusal, because two houses in a village really can
-- belong to men of the same name.
alter table houses alter column house_no drop not null;

-- A house exists on the list because a kolam was seen outside it, so that
-- is the sensible default now. 'did_not_enter' stays for a house someone
-- adds and then finds has no kolam after all (D22).
alter table houses alter column status set default 'entered';

-- A judge may add a house. They may not rename or remove one: a house with
-- marks against it belongs to every team, not to whoever typed it first.
drop policy if exists houses_judge_add on houses;
create policy houses_judge_add on houses for insert to authenticated
  with check (current_judge_team() is not null);

-- Judges need to see the whole shared list, including houses other teams
-- added. That reveals which houses exist, never what anyone scored them:
-- the marks policies are untouched.
