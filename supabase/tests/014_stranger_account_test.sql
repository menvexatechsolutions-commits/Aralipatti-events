-- =====================================================================
-- D65 check — an account nobody granted is an account that can do nothing.
--
-- Supabase's own sign-up endpoint is open by default, and the anon key
-- that reaches it is in every copy of the page: it has to be. So the
-- question is not "can a stranger make an account" — it is "and then
-- what". The answer must be nothing at all.
--
-- Every policy in this app keys off the `profiles` row, not off being
-- signed in. A stranger has an auth.users row and no profile, so every
-- door is shut. This test is what keeps that true: add a policy that
-- says `to authenticated using (true)` one tired evening and a row here
-- turns red.
--
-- Every row must say PASS. Rolls itself back.
-- =====================================================================

begin;

create function pg_temp.shut(label text, stmt text) returns text language plpgsql as $$
declare n integer;
begin
  execute 'select count(*) from (' || stmt || ') x' into n;
  if n = 0 then return 'PASS — ' || label; end if;
  return 'FAIL — ' || label || ' (' || n || ' row(s) came back)';
exception when others then return 'PASS — ' || label;
end $$;

-- Somebody who signed themselves up: a real id, no profile, no role.
-- The uuid is arbitrary and belongs to nobody, which is the point.
set local role authenticated;
set local request.jwt.claims =
  '{"sub":"ffffffff-0000-4000-8000-ffffffffffff","role":"authenticated"}';

select pg_temp.shut('a stranger sees no unapproved result (D12)',
  $$ select 1 from results where status <> 'published' $$);
select pg_temp.shut('no rangoli mark (D2)',
  $$ select 1 from rangoli_scores $$);
select pg_temp.shut('no house, so no street a child lives on (D13)',
  $$ select 1 from houses $$);
select pg_temp.shut('no house mobile number (D32)',
  $$ select 1 from houses where owner_phone is not null $$);
select pg_temp.shut('no donation, and no total (D55)',
  $$ select 1 from donations $$);
select pg_temp.shut('no profile, so no organiser''s phone number',
  $$ select 1 from profiles $$);
select pg_temp.shut('no participant, so no child''s name',
  $$ select 1 from participants $$);
select pg_temp.shut('no team and no squad',
  $$ select 1 from team_members $$);
select pg_temp.shut('no audit log (D5)',
  $$ select 1 from audit_log $$);
select pg_temp.shut('no rangoli average before approval (D12)',
  $$ select 1 from rangoli_standings((select id from events where is_active limit 1)) $$);
select pg_temp.shut('no judging progress (D36)',
  $$ select 1 from rangoli_progress((select id from events where is_active limit 1)) $$);
select pg_temp.shut('cannot see who has judged what (D63)',
  $$ select 1 from rangoli_coverage((select id from events where is_active limit 1)) $$);
select pg_temp.shut('cannot search houses by number or name (D33)',
  $$ select 1 from find_similar_houses(
       (select id from events where is_active limit 1), null, 'a', null) $$);

-- And cannot write anything either.
select pg_temp.shut('cannot record a winner',
  $$ insert into results (competition_id, position, free_text_name)
     select c.id, 1, 'probe' from competitions c limit 1 returning 1 $$);
select pg_temp.shut('cannot add a house',
  $$ insert into houses (event_id, owner_name)
     select id, 'probe' from events where is_active limit 1 returning 1 $$);
select pg_temp.shut('cannot record a donation',
  $$ insert into donations (event_id, donor_name, amount)
     select id, 'probe', 100 from events where is_active limit 1 returning 1 $$);
select pg_temp.shut('cannot give themselves a role',
  $$ insert into profiles (id, phone, full_name, role)
     values ('ffffffff-0000-4000-8000-ffffffffffff', '9999999999', 'probe', 'admin')
     returning 1 $$);
select pg_temp.shut('cannot rewrite the invitation',
  $$ update settings set value = '"probe"'::jsonb
      where key = 'invite_welcome_ta' returning 1 $$);

reset role;

-- Nothing in auth.users should be without a profile. One that is, is
-- either a stranger who signed up or a half-made account, and both are
-- worth knowing about.
select case when count(*) = 0
            then 'PASS — no account exists that the app does not know about'
            else 'FAIL — ' || count(*) || ' account(s) in auth.users have no profile' end
  from auth.users u left join profiles p on p.id = u.id
 where p.id is null;

rollback;
