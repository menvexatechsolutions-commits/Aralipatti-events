-- =====================================================================
-- D55: the donation book
--
-- The village collects money before Pongal to pay for the prizes. Today
-- that is a notebook with a name and a figure on each line, and somebody
-- adds it up at the end. Same problem as the winner list: the total is
-- only as good as the arithmetic, and nobody outside the committee can
-- see it.
--
-- Money is stored in paise as a bigint. Rupees as a float would be a
-- rounding bug waiting for the one donation that ends in 50.
--
-- Donors are adults who chose to give, so their names are not sensitive
-- the way a child's is. But publishing a list of who gave how much is a
-- village decision, not a technical one, so it is a setting the admin
-- turns on, and it is OFF until they do. Phone numbers are never public
-- either way.
--
-- Re-runnable.
-- =====================================================================

create table if not exists donations (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references events (id) on delete cascade,
  donor_name  text not null,
  place       text,                       -- street or town: two Murugans need telling apart
  phone       text,                       -- optional, for the thank-you call. Never public.
  amount      bigint not null,            -- paise
  kind        text not null default 'cash',
  note        text,
  received_on date not null default (now() at time zone 'Asia/Kolkata')::date,
  recorded_by uuid references profiles (id) on delete set null,
  created_at  timestamptz not null default now(),

  constraint donations_amount_positive check (amount > 0),
  constraint donations_amount_sane     check (amount <= 10000000000),   -- 1 crore, a typo guard
  constraint donations_name_not_blank  check (btrim(donor_name) <> ''),
  constraint donations_kind_known      check (kind in ('cash', 'upi', 'kind'))
);

create index if not exists donations_by_event on donations (event_id, received_on desc);


-- ---------------------------------------------------------------------
-- Is the donor list public?
--
-- SECURITY DEFINER: the policy body runs as the caller, and an anonymous
-- reader can read settings, but making this a function means the rule
-- lives in one place and reads the same whoever asks.
-- ---------------------------------------------------------------------

create or replace function donations_are_public() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select value::text = 'true' from settings where key = 'donors_public'), false)
$$;

revoke execute on function donations_are_public() from public;
grant execute on function donations_are_public() to anon, authenticated;


-- ---------------------------------------------------------------------
-- Who may read and write
-- ---------------------------------------------------------------------

alter table donations enable row level security;

revoke all on donations from anon, authenticated;

-- An anonymous reader sees the name, the place, the amount and the date.
-- Not the phone number, not who recorded it, not the private note.
grant select (id, event_id, donor_name, place, amount, kind, received_on) on donations to anon;
grant select on donations to authenticated;
grant insert, update, delete on donations to authenticated;

drop policy if exists donations_read_public on donations;
create policy donations_read_public on donations
  for select to anon
  using (donations_are_public());

drop policy if exists donations_read_admin on donations;
create policy donations_read_admin on donations
  for select to authenticated
  using (is_admin() and is_active_user());

drop policy if exists donations_write_admin on donations;
create policy donations_write_admin on donations
  for all to authenticated
  using (is_admin() and is_active_user())
  with check (is_admin() and is_active_user());


-- ---------------------------------------------------------------------
-- Every change to the money is logged
--
-- The same reason results are logged: a figure that changes after the
-- fact, with nobody's name against it, is how a collection loses the
-- village's trust.
-- ---------------------------------------------------------------------

drop trigger if exists audit_donations on donations;
create trigger audit_donations
  after insert or update or delete on donations
  for each row execute function audit_write();


-- ---------------------------------------------------------------------
-- The total, without handing out the rows
--
-- The public page needs one number. Reading every row to add them up
-- would mean granting the rows, which is a different decision.
-- ---------------------------------------------------------------------

create or replace function donations_total(p_event_id uuid)
returns table (donor_count bigint, total_amount bigint)
language sql stable security definer set search_path = public as $$
  select count(*)::bigint, coalesce(sum(amount), 0)::bigint
  from donations
  where event_id = p_event_id
    and (donations_are_public() or (is_admin() and is_active_user()))
$$;

revoke execute on function donations_total(uuid) from public;
grant execute on function donations_total(uuid) to anon, authenticated;


insert into settings (key, value) values
  ('donors_public', 'false'::jsonb)      -- D55: off until the admin decides otherwise
on conflict (key) do nothing;
