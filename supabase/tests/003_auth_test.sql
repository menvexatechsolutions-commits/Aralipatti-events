-- =====================================================================
-- Batch 1.3 check — the lockout rule bites, and only the server can call it
--
-- Run in the SQL Editor. Every row must say PASS.
-- Creates its own throwaway profile and rolls everything back.
--
-- What this file does NOT test is the PIN itself: Supabase Auth holds that,
-- bcrypt-hashed in auth.users. Test that by typing a wrong PIN into the
-- sign-in screen five times, which is step 3 in docs/04-setup.md.
-- =====================================================================

begin;

-- A throwaway account. profiles.id normally points at a real auth.users row,
-- and creating one of those by hand is a worse idea than dropping the link
-- for the length of a transaction that rolls back. What is under test is the
-- lockout arithmetic, not the foreign key.
alter table profiles drop constraint profiles_id_fkey;

insert into profiles (id, phone, full_name, role, is_active)
values ('aa000000-0000-4000-8000-00000000bbbb', '9000000001', 'Lockout test', 'organiser', true);

select case when count(*) = 1 then 'PASS — ' else 'FAIL — ' end
       || 'a fresh account is not locked'
from auth_signin_check('9000000001') where locked_until is null and is_active;

-- Four wrong PINs: annoying, but still usable.
do $$ begin
  perform auth_record_failure('9000000001');
  perform auth_record_failure('9000000001');
  perform auth_record_failure('9000000001');
  perform auth_record_failure('9000000001');
end $$;

select case when count(*) = 1 then 'PASS — ' else 'FAIL — ' end
       || 'four wrong PINs do not lock the account'
from auth_signin_check('9000000001') where locked_until is null;

select case when failed_attempts = 4 then 'PASS — ' else 'FAIL — ' end
       || 'four failures are counted'
from profiles where phone = '9000000001';

-- The fifth locks it.
select case when auth_record_failure('9000000001') is not null
            then 'PASS — ' else 'FAIL — ' end
       || 'the fifth wrong PIN locks the account';

select case when count(*) = 1 then 'PASS — ' else 'FAIL — ' end
       || 'a locked account reports when it unlocks'
from auth_signin_check('9000000001') where locked_until > now();

select case when locked_until between now() + interval '14 minutes' and now() + interval '16 minutes'
            then 'PASS — ' else 'FAIL — ' end
       || 'the lock lasts 15 minutes'
from profiles where phone = '9000000001';

-- A correct PIN clears everything, so five wrong tries spread over a week
-- never add up to a lockout.
do $$ begin perform auth_record_success('9000000001'); end $$;

select case when failed_attempts = 0 and locked_until is null
            then 'PASS — ' else 'FAIL — ' end
       || 'a correct PIN clears the count and the lock'
from profiles where phone = '9000000001';

-- An unknown phone number must not error, or sign-in would leak which
-- numbers have accounts through the difference between an error and a refusal.
select case when auth_record_failure('9000000099') is null
            then 'PASS — ' else 'FAIL — ' end
       || 'an unknown number is handled quietly';

select case when count(*) = 0 then 'PASS — ' else 'FAIL — ' end
       || 'an unknown number returns no account'
from auth_signin_check('9000000099');

-- The functions must be unreachable from the browser. If anon could call
-- auth_record_success, five wrong PINs would never lock anything.
select case when count(*) = 0 then 'PASS — ' else 'FAIL — ' end
       || 'anon and authenticated cannot call the lockout functions'
from information_schema.role_routine_grants
where routine_name in ('auth_record_failure', 'auth_record_success', 'auth_signin_check')
  and grantee in ('anon', 'authenticated', 'PUBLIC');

rollback;
