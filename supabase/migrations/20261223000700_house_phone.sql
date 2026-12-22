-- =====================================================================
-- D32: a house may carry a mobile number, and it is what settles identity
--
-- A name can be spelled two ways by two teams; a door number can be
-- missing or unreadable; a mobile number is neither. Asking "உங்க நம்பர்?"
-- at the gate takes a moment and gives the one identifier that two judge
-- teams cannot disagree about.
--
-- Optional, not required. Some households will not have one, some will not
-- want to give it, and a judge standing at a gate must never be stuck.
--
-- **This number is never public.** The public may read a house's owner
-- name and nothing else (D13). The column grants below are the enforcement:
-- anon is granted specific columns of `houses`, and this is not one of
-- them, so asking for it is refused outright rather than quietly ignored.
--
-- Re-runnable.
-- =====================================================================

alter table houses add column if not exists owner_phone text;

do $$ begin
  alter table houses add constraint houses_phone_format
    check (owner_phone is null or owner_phone ~ '^[6-9][0-9]{9}$');
exception when duplicate_object then null; end $$;

-- Unique where present. Postgres allows many NULLs in a unique index, so
-- the houses without a number simply coexist.
create unique index if not exists houses_phone_unique
  on houses (event_id, owner_phone) where owner_phone is not null;

-- Judges and the admin can see it; the public cannot. Stated again here
-- rather than relied on: a new column on a granted table is easy to leak
-- by accident, and this one belongs to a villager.
grant select (owner_phone) on houses to authenticated;
revoke select (owner_phone) on houses from anon;
