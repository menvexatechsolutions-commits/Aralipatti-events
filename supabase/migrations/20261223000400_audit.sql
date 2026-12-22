-- =====================================================================
-- Batch 1.6 — the audit log
--
-- D5: every change to a result is recorded, with who made it and why.
--
-- This is a trigger, not application code, for one reason: a correction
-- made outside the app — from the SQL editor, from a script, from a future
-- screen somebody writes in a hurry — is still recorded. Logging in the
-- route handler would only cover the route handler.
--
-- Re-runnable.
-- =====================================================================

-- ---------------------------------------------------------------------
-- The log itself
--
-- SECURITY DEFINER so it writes regardless of who triggered it: nobody has
-- an insert grant on audit_log, and nobody should.
-- ---------------------------------------------------------------------

create or replace function audit_write() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_before jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_after  jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
begin
  insert into audit_log (entity, entity_id, action, before, after, actor_id, reason)
  values (
    tg_table_name,
    coalesce((v_after ->> 'id')::uuid, (v_before ->> 'id')::uuid),
    lower(tg_op),
    v_before,
    v_after,
    auth.uid(),                                   -- null when run from a script, which is itself worth knowing
    coalesce(v_after ->> 'correction_reason', v_before ->> 'correction_reason')
  );
  return coalesce(new, old);
end $$;


-- ---------------------------------------------------------------------
-- A published result cannot be changed quietly
--
-- The reason is required by the database, not by the form. A screen can be
-- bypassed; this cannot.
-- ---------------------------------------------------------------------

create or replace function results_protect_published() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    if old.status = 'published' then
      raise exception 'A published result cannot be deleted. Correct it instead, with a reason (D5).';
    end if;
    return old;
  end if;

  if tg_op = 'UPDATE' and old.status = 'published' then
    if new.correction_reason is null or btrim(new.correction_reason) = '' then
      raise exception 'Changing a published result needs a reason (D5).';
    end if;
  end if;

  return new;
end $$;


-- ---------------------------------------------------------------------
-- The log is append-only, for everybody
--
-- RLS already stops the app writing here. This stops the owner too, which
-- matters: the owner is who a script connects as.
-- ---------------------------------------------------------------------

create or replace function audit_immutable() returns trigger
language plpgsql as $$
begin
  raise exception 'The audit log is append-only. An entry cannot be changed or removed.';
end $$;


-- ---------------------------------------------------------------------
-- Wiring
-- ---------------------------------------------------------------------

drop trigger if exists results_protect_published on results;
create trigger results_protect_published
  before update or delete on results
  for each row execute function results_protect_published();

drop trigger if exists audit_results on results;
create trigger audit_results
  after insert or update or delete on results
  for each row execute function audit_write();

-- Changing who runs a competition, or how many prizes it gives, is just as
-- consequential as changing a winner.
drop trigger if exists audit_competitions on competitions;
create trigger audit_competitions
  after insert or update or delete on competitions
  for each row execute function audit_write();

-- Roles, team changes and switching an account off.
--
-- Updates are filtered deliberately. Every wrong PIN writes to this table
-- (failed_attempts, locked_until), and logging those would bury the entries
-- that matter under sign-in noise. A lockout is already visible in
-- profiles.locked_until; what needs a permanent record is somebody's role
-- changing.
drop trigger if exists audit_profiles on profiles;
create trigger audit_profiles
  after insert or delete on profiles
  for each row execute function audit_write();

drop trigger if exists audit_profiles_update on profiles;
create trigger audit_profiles_update
  after update on profiles
  for each row
  when (
    old.role          is distinct from new.role
    or old.is_active  is distinct from new.is_active
    or old.judge_team_id is distinct from new.judge_team_id
    or old.phone      is distinct from new.phone
    or old.full_name  is distinct from new.full_name
  )
  execute function audit_write();

drop trigger if exists audit_judge_teams on judge_teams;
create trigger audit_judge_teams
  after insert or update or delete on judge_teams
  for each row execute function audit_write();

drop trigger if exists audit_immutable on audit_log;
create trigger audit_immutable
  before update or delete on audit_log
  for each row execute function audit_immutable();


-- A correct PIN used to write to profiles even when there was nothing to
-- clear, which was a pointless write on every single sign-in.
create or replace function auth_record_success(p_phone text)
returns void
language sql security definer set search_path = public as $$
  update profiles
     set failed_attempts = 0, locked_until = null
   where phone = p_phone
     and (failed_attempts <> 0 or locked_until is not null);
$$;

revoke all on function auth_record_success(text) from public, anon, authenticated;
