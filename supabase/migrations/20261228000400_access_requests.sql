-- =====================================================================
-- D79 — people can ask for an account; the admin decides
--
-- There was no way in at all. Every account had to be created by the
-- admin from a screen, which meant an organiser who turned up on the day
-- willing to help had to find the admin, and the admin had to stop what
-- they were doing.
--
-- This is deliberately NOT Supabase's own public sign-up. That creates a
-- real account in auth.users the moment somebody fills a form, and one
-- that nobody granted anything can still sit there forever. What goes in
-- here is a request: a name, a number, and what they want to help with.
-- No account exists until the admin approves it, and approving goes
-- through the same service-role path that has always created accounts.
--
-- Anon never touches the table. It calls one function, which does the
-- checking that anon could not be trusted to do and could not read the
-- data for anyway: is this number already an account, is there already a
-- request open for it, and is the queue being flooded.
--
-- Re-runnable.
-- =====================================================================

create table if not exists access_requests (
  id          uuid primary key default gen_random_uuid(),
  full_name   text not null,
  phone       text not null,
  wants       user_role not null,
  note        text,
  status      text not null default 'pending',
  decided_by  uuid references profiles (id) on delete set null,
  decided_at  timestamptz,
  created_at  timestamptz not null default now(),

  constraint access_requests_phone_format check (phone ~ '^[0-9]{10}$'),
  constraint access_requests_name_length  check (char_length(full_name) between 2 and 60),
  constraint access_requests_note_length  check (note is null or char_length(note) <= 200),
  constraint access_requests_status       check (status in ('pending','approved','declined')),
  -- A decision has a decider, and an open request has none.
  constraint access_requests_decided_shape check (
    (status = 'pending' and decided_by is null and decided_at is null)
    or (status <> 'pending' and decided_at is not null)
  )
);

-- One open request per number. A second try while the first is waiting
-- is the same person pressing the button again, not a new request.
create unique index if not exists access_requests_one_open
  on access_requests (phone) where status = 'pending';

create index if not exists access_requests_queue
  on access_requests (status, created_at desc);

alter table access_requests enable row level security;

-- Nobody reads this but the admin. Not the person who filled it in
-- either: a form that reads back would tell a stranger whether a number
-- already has an account here.
drop policy if exists access_requests_admin on access_requests;
create policy access_requests_admin on access_requests for all to authenticated
  using (is_admin()) with check (is_admin());

grant select, insert, update, delete on access_requests to authenticated;

-- No grant to anon at all. The function below is the only way in, and it
-- runs as its owner.


/**
 * Asking for an account.
 *
 * Returns a plain word rather than raising, because the form has to say
 * something useful and an exception across PostgREST says nothing
 * useful. "sent" either way when the number is already known: telling a
 * stranger that a number is or is not an account here is a small leak
 * with no purpose.
 */
create or replace function request_access(
  p_name  text,
  p_phone text,
  p_wants text,
  p_note  text default null
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_name  text := btrim(coalesce(p_name, ''));
  v_note  text := nullif(btrim(coalesce(p_note, '')), '');
  v_open  int;
begin
  if char_length(v_name) < 2 or char_length(v_name) > 60 then
    return 'name';
  end if;

  if v_phone !~ '^[6-9][0-9]{9}$' then
    return 'phone';
  end if;

  if p_wants not in ('organiser', 'judge') then
    return 'wants';          -- nobody asks to be made an admin
  end if;

  if v_note is not null and char_length(v_note) > 200 then
    v_note := left(v_note, 200);
  end if;

  -- A flood would fill the admin's screen on the one morning they have
  -- no time to read it. Well above any real village's worth of helpers.
  select count(*) into v_open from access_requests where status = 'pending';
  if v_open >= 100 then
    return 'full';
  end if;

  -- Already an account, or already waiting: say sent, change nothing.
  if exists (select 1 from profiles where phone = v_phone)
     or exists (select 1 from access_requests
                 where phone = v_phone and status = 'pending') then
    return 'sent';
  end if;

  insert into access_requests (full_name, phone, wants, note)
  values (v_name, v_phone, p_wants::user_role, v_note);

  return 'sent';
end $$;

revoke execute on function request_access(text, text, text, text) from public;
grant execute on function request_access(text, text, text, text) to anon, authenticated;


/**
 * Turning a request down, or marking one approved once the account has
 * been made. Admin only, and on the record either way.
 */
create or replace function decide_access_request(p_id uuid, p_status text)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_before access_requests%rowtype;
begin
  if not (is_admin() and is_active_user()) then
    raise exception 'Only an admin can decide an account request.';
  end if;

  if p_status not in ('approved', 'declined') then
    raise exception 'A request is approved or declined.';
  end if;

  select * into v_before from access_requests where id = p_id;
  if v_before.id is null then return false; end if;
  if v_before.status <> 'pending' then return false; end if;

  update access_requests
     set status = p_status, decided_by = auth.uid(), decided_at = now()
   where id = p_id;

  insert into audit_log (entity, entity_id, action, before, after, actor_id)
  values ('access_requests', p_id, p_status,
          to_jsonb(v_before),
          to_jsonb((select a from access_requests a where a.id = p_id)),
          auth.uid());

  return true;
end $$;

revoke execute on function decide_access_request(uuid, text) from public, anon;
grant execute on function decide_access_request(uuid, text) to authenticated;
