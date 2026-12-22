-- =====================================================================
-- Aralipatti Pongal 2027 — batch 1.1, initial schema
--
-- Rules live here, not only in the application. A rule enforced only in
-- React survives until the first bug in React; a rule enforced here holds
-- however the row arrives.
--
-- Decisions encoded below: D8/D28 (age groups and the adult floor),
-- D9 (places vs big prizes), D12 (nothing public before approval),
-- D22 (did-not-enter is not a zero), D26 (ties checked after submission).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- enums

create type user_role          as enum ('admin', 'organiser', 'judge');
create type category_kind      as enum ('kids', 'men', 'women', 'open');
create type gender             as enum ('boy', 'girl', 'mixed');
create type competition_type   as enum ('race', 'team', 'judged', 'registered_individual', 'chance');
create type competition_status as enum ('planned', 'open', 'running', 'done');
create type team_format        as enum ('knockout', 'league', 'single_match', 'none');
create type result_status      as enum ('draft', 'pending_approval', 'published');
create type house_status       as enum ('not_marked', 'entered', 'did_not_enter');

-- ------------------------------------------------------------- helpers

create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -------------------------------------------------------------- events

create table events (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  year          int  not null unique,
  start_date    date not null,
  end_date      date not null,
  is_active     boolean not null default false,
  archived_json jsonb,
  created_at    timestamptz not null default now(),
  constraint events_dates_ok check (end_date >= start_date)
);

-- Exactly one event can be the live one.
create unique index events_single_active on events (is_active) where is_active;

-- ------------------------------------------------------------ profiles
-- One row per person who signs in. `id` matches the Supabase auth user,
-- so row-level security in batch 1.5 can key off auth.uid().

create table profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  phone           text not null unique,
  full_name       text not null,
  role            user_role not null,
  judge_team_id   uuid,                       -- set below, after judge_teams exists
  is_active       boolean not null default true,
  failed_attempts int not null default 0,
  locked_until    timestamptz,
  created_at      timestamptz not null default now(),
  constraint profiles_phone_format check (phone ~ '^[0-9]{10}$')
);

-- ---------------------------------------------------------- categories

create table categories (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references events (id) on delete cascade,
  name_ta    text not null,
  name_en    text not null,
  kind       category_kind not null,
  age_min    int,
  age_max    int,
  gender     gender not null default 'mixed',
  sort_order int not null default 0,

  constraint categories_age_order check (
    age_min is null or age_max is null or age_min <= age_max
  ),

  -- D8: a children's group always has both bounds and a boys/girls split.
  -- Under 5 = 1–4, Under 10 = 5–9, Under 15 = 10–15.
  constraint categories_kids_shape check (
    kind <> 'kids'
    or (age_min is not null and age_max is not null and gender in ('boy', 'girl'))
  ),

  -- D28: the adult games start at 16 and have no upper bound.
  constraint categories_adult_floor check (
    kind not in ('men', 'women') or (age_min = 16 and age_max is null)
  ),

  -- D27: open to all has no age range and no gender split.
  constraint categories_open_shape check (
    kind <> 'open' or (age_min is null and age_max is null and gender = 'mixed')
  ),

  -- Makes the seed re-runnable, and stops an admin creating the same
  -- category twice on a busy morning.
  constraint categories_name_unique unique (event_id, name_en)
);

create index categories_event on categories (event_id, sort_order);

-- -------------------------------------------------------- competitions

create table competitions (
  id                       uuid primary key default gen_random_uuid(),
  event_id                 uuid not null references events (id) on delete cascade,
  category_id              uuid not null references categories (id) on delete restrict,
  name_ta                  text not null,
  name_en                  text not null,
  type                     competition_type not null,
  rules_ta                 text,
  rules_en                 text,
  organiser_id             uuid references profiles (id) on delete set null,
  status                   competition_status not null default 'planned',

  -- D9: two numbers. Places are recorded and named; big prizes are the
  -- subset of those that take the real prize. The rest read as motivational.
  max_prize_places         int not null default 3,
  big_prize_places         int not null default 3,

  -- D10: a different thing — the small gift for everyone who did not place.
  participation_gift       boolean not null default true,
  participation_gift_count int not null default 0,   -- 0 means one for each

  team_format              team_format not null default 'none',
  scheduled_at             timestamptz,
  venue                    text,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),

  constraint competitions_places_range check (max_prize_places between 1 and 10),
  constraint competitions_big_within_max check (big_prize_places between 0 and max_prize_places),
  constraint competitions_gift_count check (participation_gift_count >= 0),
  constraint competitions_team_format_only_for_teams check (
    type = 'team' or team_format = 'none'
  ),

  -- One competition of a given name per category. Re-runnable seed, and no
  -- accidental duplicate on the admin screen.
  constraint competitions_name_unique unique (event_id, category_id, name_en)
);

create index competitions_event on competitions (event_id);
create index competitions_organiser on competitions (organiser_id);

create trigger competitions_touch
  before update on competitions
  for each row execute function set_updated_at();

-- ---------------------------------------------------------- participants

create table participants (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references events (id) on delete cascade,
  name        text not null,
  father_name text,
  age         int,
  gender      gender,
  street      text,
  house_no    text,
  phone       text,
  created_at  timestamptz not null default now(),
  constraint participants_age_sane check (age is null or age between 1 and 120)
);

-- Autocomplete on the winner-entry screen reads this.
create index participants_event_name on participants (event_id, name);

-- ---------------------------------------------------------------- teams

create table teams (
  id             uuid primary key default gen_random_uuid(),
  competition_id uuid not null references competitions (id) on delete cascade,
  name           text not null,
  captain_name   text,
  street         text,
  created_at     timestamptz not null default now(),
  constraint teams_name_unique unique (competition_id, name)
);

create table team_members (
  id             uuid primary key default gen_random_uuid(),
  team_id        uuid not null references teams (id) on delete cascade,
  participant_id uuid references participants (id) on delete set null,
  plain_name     text,
  constraint team_members_has_someone check (
    participant_id is not null or plain_name is not null
  )
);

create index team_members_team on team_members (team_id);

-- --------------------------------------------------------- registrations

create table registrations (
  id             uuid primary key default gen_random_uuid(),
  competition_id uuid not null references competitions (id) on delete cascade,
  participant_id uuid references participants (id) on delete cascade,
  team_id        uuid references teams (id) on delete cascade,
  registered_at  timestamptz not null default now(),
  registered_by  uuid references profiles (id) on delete set null,
  constraint registrations_one_subject check (
    (participant_id is not null)::int + (team_id is not null)::int = 1
  )
);

create unique index registrations_no_double_participant
  on registrations (competition_id, participant_id) where participant_id is not null;
create unique index registrations_no_double_team
  on registrations (competition_id, team_id) where team_id is not null;

-- --------------------------------------------------------------- houses
-- Rangoli is judged by house (D21), not by team.

create table houses (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references events (id) on delete cascade,
  house_no   text not null,
  owner_name text not null,
  street     text,
  -- D22: a house with no kolam is 'did_not_enter', never a zero mark.
  status     house_status not null default 'not_marked',
  created_at timestamptz not null default now(),
  constraint houses_no_unique unique (event_id, house_no)
);

create index houses_event_status on houses (event_id, status);

-- ---------------------------------------------------------- judge teams

create table judge_teams (
  id           uuid primary key default gen_random_uuid(),
  event_id     uuid not null references events (id) on delete cascade,
  name         text not null,
  member_names text[] not null default '{}',
  -- Set once, by the team, when it finishes. This is what unlocks averaging
  -- and the tie check (D23, D26).
  submitted_at timestamptz,
  created_at   timestamptz not null default now(),
  constraint judge_teams_name_unique unique (event_id, name)
);

alter table profiles
  add constraint profiles_judge_team_fk
  foreign key (judge_team_id) references judge_teams (id) on delete set null;

-- Only a judge may belong to a judge team, and a judge must.
alter table profiles
  add constraint profiles_judge_team_shape check (
    (role = 'judge') = (judge_team_id is not null)
  );

-- ------------------------------------------------------- rangoli scores

create table rangoli_scores (
  id            uuid primary key default gen_random_uuid(),
  house_id      uuid not null references houses (id) on delete cascade,
  judge_team_id uuid not null references judge_teams (id) on delete cascade,
  mark          int not null,
  recorded_at   timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint rangoli_mark_range check (mark between 0 and 100),
  constraint rangoli_one_mark_per_team_house unique (house_id, judge_team_id)
);

create index rangoli_scores_team on rangoli_scores (judge_team_id);

create trigger rangoli_scores_touch
  before update on rangoli_scores
  for each row execute function set_updated_at();

-- A team cannot change its marks after it has submitted.
create or replace function rangoli_scores_locked_after_submit()
returns trigger
language plpgsql
as $$
declare
  submitted timestamptz;
  team uuid;
begin
  team := coalesce(new.judge_team_id, old.judge_team_id);
  select submitted_at into submitted from judge_teams where id = team;
  if submitted is not null then
    raise exception 'judge team % has already submitted; marks are final', team
      using errcode = 'check_violation';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger rangoli_scores_locked
  before insert or update or delete on rangoli_scores
  for each row execute function rangoli_scores_locked_after_submit();

-- -------------------------------------------------------------- results

create table results (
  id                    uuid primary key default gen_random_uuid(),
  competition_id        uuid not null references competitions (id) on delete cascade,
  position              int not null,

  -- Exactly one of these four identifies the winner. free_text_name is what
  -- makes winner-only recording work: a running race needs no participant row.
  participant_id        uuid references participants (id) on delete set null,
  team_id               uuid references teams (id) on delete set null,
  house_id              uuid references houses (id) on delete set null,
  free_text_name        text,
  free_text_father_name text,

  -- D12: nothing is public until an admin approves it.
  status                result_status not null default 'pending_approval',
  recorded_by           uuid references profiles (id) on delete set null,
  recorded_at           timestamptz not null default now(),
  approved_by           uuid references profiles (id) on delete set null,
  approved_at           timestamptz,
  correction_reason     text,
  updated_at            timestamptz not null default now(),

  constraint results_position_positive check (position >= 1),

  constraint results_one_subject check (
    (participant_id is not null)::int +
    (team_id        is not null)::int +
    (house_id       is not null)::int +
    (free_text_name is not null)::int = 1
  ),

  -- Published and approved are the same fact; neither can exist without the other.
  constraint results_published_is_approved check (
    (status = 'published') = (approved_by is not null and approved_at is not null)
  )
);

-- No two second places in one competition.
create unique index results_one_per_place on results (competition_id, position);
create index results_competition_status on results (competition_id, status);

create trigger results_touch
  before update on results
  for each row execute function set_updated_at();

-- A place may not exceed the cap the admin set, and the winner must be the
-- right kind of thing for the competition (a team game cannot be won by a house).
create or replace function results_shape_matches_competition()
returns trigger
language plpgsql
as $$
declare
  comp competitions%rowtype;
begin
  select * into comp from competitions where id = new.competition_id;

  if new.position > comp.max_prize_places then
    raise exception 'place % is beyond the % places allowed for this competition',
      new.position, comp.max_prize_places
      using errcode = 'check_violation';
  end if;

  if comp.type = 'team' and new.team_id is null then
    raise exception 'a team competition must be won by a team'
      using errcode = 'check_violation';
  end if;

  if comp.type = 'judged' and new.house_id is null then
    raise exception 'a judged competition must be won by a house'
      using errcode = 'check_violation';
  end if;

  if comp.type <> 'team' and new.team_id is not null then
    raise exception 'only a team competition may be won by a team'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create trigger results_shape
  before insert or update on results
  for each row execute function results_shape_matches_competition();

-- --------------------------------------------------------- gift records

create table gift_records (
  id             uuid primary key default gen_random_uuid(),
  competition_id uuid not null references competitions (id) on delete cascade,
  participant_id uuid references participants (id) on delete set null,
  house_id       uuid references houses (id) on delete set null,
  plain_name     text,
  given_at       timestamptz not null default now(),
  given_by       uuid references profiles (id) on delete set null,
  constraint gift_records_one_subject check (
    (participant_id is not null)::int +
    (house_id       is not null)::int +
    (plain_name     is not null)::int = 1
  )
);

create index gift_records_competition on gift_records (competition_id);

-- ------------------------------------------------------------ audit log
-- Written by a trigger in batch 1.6, so a correction cannot be made
-- invisibly even from the database side.

create table audit_log (
  id        bigint generated always as identity primary key,
  entity    text not null,
  entity_id uuid not null,
  action    text not null,
  before    jsonb,
  after     jsonb,
  actor_id  uuid references profiles (id) on delete set null,
  reason    text,
  at        timestamptz not null default now()
);

create index audit_log_entity on audit_log (entity, entity_id, at desc);

-- ------------------------------------------------------------- settings

create table settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------- lock everything down
-- RLS on with no policies denies every ordinary client. Batch 1.5 opens
-- precisely what each role needs. Nothing is readable in between, which is
-- the safe direction to be wrong in.

alter table events         enable row level security;
alter table profiles       enable row level security;
alter table categories     enable row level security;
alter table competitions   enable row level security;
alter table participants   enable row level security;
alter table teams          enable row level security;
alter table team_members   enable row level security;
alter table registrations  enable row level security;
alter table houses         enable row level security;
alter table judge_teams    enable row level security;
alter table rangoli_scores enable row level security;
alter table results        enable row level security;
alter table gift_records   enable row level security;
alter table audit_log      enable row level security;
alter table settings       enable row level security;
