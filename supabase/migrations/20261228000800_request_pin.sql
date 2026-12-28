-- =====================================================================
-- D86 — the person asking chooses their own PIN, and it is never
--       written down
--
-- Approving used to make up a PIN and show it once for the admin to
-- read out. That meant a phone call for every account, on the morning
-- the admin has least time, and a number read aloud across a noisy
-- ground.
--
-- Now the person types the PIN they want when they ask. Approving makes
-- the account and they already know how to sign in. Nobody reads
-- anything out.
--
-- The PIN is NOT stored on the request. A chosen PIN sitting in a table
-- for three days, readable by whoever can read the queue, is worse than
-- the phone call it saves. Instead the auth account is created at the
-- moment of asking, with no profile row against it - and an account
-- with no profile can do nothing at all on this database, which is not
-- an assertion but a thing proved by nineteen checks in
-- 014_stranger_account_test.sql. Supabase hashes the PIN on the way in
-- and it exists nowhere in readable form, here or anywhere else.
--
-- Approving inserts the profile. Declining deletes the auth account. A
-- request still waiting is an account that can sign in and see nothing.
--
-- Re-runnable.
-- =====================================================================

alter table access_requests
  add column if not exists auth_user_id uuid;

comment on column access_requests.auth_user_id is
  'The auth account made when they asked. No profile until an admin approves, so it can do nothing until then. Never holds a PIN.';


/**
 * Asking for an account, now returning the row id so the server can
 * attach the auth account to it.
 *
 * Returns one word on refusal, as before; on success 'sent:<uuid>'.
 * Still says 'sent' for a number already known, and still writes
 * nothing for it: whether a number is an account here is nobody's
 * business.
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
  v_id    uuid;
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

  select count(*) into v_open from access_requests where status = 'pending';
  if v_open >= 100 then
    return 'full';
  end if;

  if exists (select 1 from profiles where phone = v_phone)
     or exists (select 1 from access_requests
                 where phone = v_phone and status = 'pending') then
    return 'sent';
  end if;

  insert into access_requests (full_name, phone, wants, note)
  values (v_name, v_phone, p_wants::user_role, v_note)
  returning id into v_id;

  return 'sent:' || v_id::text;
end $$;

revoke execute on function request_access(text, text, text, text) from public;
grant execute on function request_access(text, text, text, text) to anon, authenticated;


/**
 * Attaches the auth account to the request it belongs to.
 *
 * Called by the server immediately after creating it, with the service
 * role. Anon can write nothing to this table and cannot reach here.
 */
create or replace function attach_request_account(p_id uuid, p_user uuid)
returns boolean
language plpgsql security definer set search_path = public as $$
declare v_rows int;
begin
  update access_requests
     set auth_user_id = p_user
   where id = p_id and status = 'pending' and auth_user_id is null;
  get diagnostics v_rows = row_count;
  return v_rows > 0;
end $$;

revoke execute on function attach_request_account(uuid, uuid) from public, anon;
grant execute on function attach_request_account(uuid, uuid) to service_role;


/** Dropping a request whose auth account could not be made. */
create or replace function abandon_request(p_id uuid)
returns boolean
language plpgsql security definer set search_path = public as $$
declare v_rows int;
begin
  delete from access_requests where id = p_id and status = 'pending' and auth_user_id is null;
  get diagnostics v_rows = row_count;
  return v_rows > 0;
end $$;

revoke execute on function abandon_request(uuid) from public, anon;
grant execute on function abandon_request(uuid) to service_role;
