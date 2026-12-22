-- =====================================================================
-- Batch 1.3 — sign-in support
--
-- Supabase Auth stores the PIN itself: bcrypt-hashed in auth.users, never
-- in a table of ours and never as typed. What lives here is only the
-- lockout bookkeeping, on columns profiles already has.
--
-- All three functions are SECURITY DEFINER and are revoked from anon and
-- authenticated. Only the service role may call them, from the sign-in
-- route on the server. If the browser could call auth_record_success,
-- an attacker would simply reset their own failure count.
-- =====================================================================

-- Rule: 5 wrong PINs locks the account for 15 minutes.
-- Change these two numbers and the whole rule changes.
create or replace function auth_lockout_limit() returns int
  language sql immutable as $$ select 5 $$;

create or replace function auth_lockout_minutes() returns int
  language sql immutable as $$ select 15 $$;


-- What the sign-in route needs to know before it tries the PIN.
-- Returns no row when the phone number belongs to nobody.
create or replace function auth_signin_check(p_phone text)
returns table (is_active boolean, locked_until timestamptz, role user_role)
language sql stable security definer set search_path = public as $$
  select p.is_active,
         case when p.locked_until > now() then p.locked_until end,
         p.role
  from profiles p
  where p.phone = p_phone;
$$;


-- One wrong PIN. Locks the account once the limit is reached.
create or replace function auth_record_failure(p_phone text)
returns timestamptz
language plpgsql security definer set search_path = public as $$
declare
  v_fails int;
  v_until timestamptz;
begin
  update profiles
     set failed_attempts = failed_attempts + 1
   where phone = p_phone
  returning failed_attempts into v_fails;

  if v_fails is null then
    return null;                      -- no such account; nothing to lock
  end if;

  if v_fails >= auth_lockout_limit() then
    v_until := now() + (auth_lockout_minutes() || ' minutes')::interval;
    update profiles
       set locked_until = v_until, failed_attempts = 0
     where phone = p_phone;
    return v_until;
  end if;

  return null;
end; $$;


-- A correct PIN clears the slate, so five wrong tries spread over a week
-- never add up to a lockout.
create or replace function auth_record_success(p_phone text)
returns void
language sql security definer set search_path = public as $$
  update profiles
     set failed_attempts = 0, locked_until = null
   where phone = p_phone;
$$;


revoke all on function auth_lockout_limit()        from public, anon, authenticated;
revoke all on function auth_lockout_minutes()      from public, anon, authenticated;
revoke all on function auth_signin_check(text)     from public, anon, authenticated;
revoke all on function auth_record_failure(text)   from public, anon, authenticated;
revoke all on function auth_record_success(text)   from public, anon, authenticated;
