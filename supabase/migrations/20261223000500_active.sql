-- =====================================================================
-- Switching an account off has to mean something
--
-- Found while testing Phase 2: setting profiles.is_active = false stopped
-- our own sign-in route, but Supabase Auth knows nothing about that table,
-- so the token endpoint still issued a valid token to a switched-off
-- account. The anon key is in the browser bundle, so that endpoint is
-- reachable by anyone.
--
-- Most policies were already safe, because current_role_name() requires an
-- active profile. These were not: several reads said `using (true)` for any
-- signed-in person, which let a switched-off account keep reading children's
-- ages, phone numbers and street addresses.
--
-- The other half of the fix is in the admin API, which now bans the auth
-- account as well, so no new token is issued at all.
--
-- Re-runnable.
-- =====================================================================

create or replace function is_active_user() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and is_active)
$$;

grant execute on function is_active_user() to anon, authenticated;


drop policy if exists houses_read on houses;
create policy houses_read_public on houses for select to anon using (true);
create policy houses_read_signed_in on houses for select to authenticated using (is_active_user());

drop policy if exists participants_signed_in on participants;
create policy participants_signed_in on participants for select to authenticated
  using (is_active_user());

drop policy if exists teams_signed_in on teams;
create policy teams_signed_in on teams for select to authenticated
  using (is_active_user());

drop policy if exists team_members_read on team_members;
create policy team_members_read on team_members for select to authenticated
  using (is_active_user());

drop policy if exists registrations_read on registrations;
create policy registrations_read on registrations for select to authenticated
  using (is_active_user());

-- An organiser who has been switched off keeps nothing but what the public
-- already sees.
drop policy if exists results_read_signed_in on results;
create policy results_read_signed_in on results for select to authenticated
  using (
    status = 'published'
    or (
      is_active_user()
      and (
        is_admin()
        or exists (
          select 1 from competitions c
          where c.id = results.competition_id and c.organiser_id = auth.uid()
        )
      )
    )
  );
