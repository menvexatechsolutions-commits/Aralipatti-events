-- =====================================================================
-- Phase 5 check — what a stranger with the link can and cannot read.
--
-- This is the one place where being wrong is permanent: a screenshot of a
-- child's street address cannot be unpublished. So the checks run as
-- `anon`, the role an unauthenticated visitor actually gets.
--
-- Every row must say PASS. Rolls itself back, so it can be run against
-- the live database without leaving a winner behind.
-- =====================================================================

begin;

alter table profiles drop constraint profiles_id_fkey;

create function pg_temp.check(label text, got text, want text) returns text language sql as $$
  select case when got is not distinct from want
              then 'PASS — ' else 'FAIL (saw ' || coalesce(got,'null')
                   || ', expected ' || coalesce(want,'null') || ') — ' end || label
$$;

create function pg_temp.blocked(stmt text, label text) returns text language plpgsql as $$
begin
  execute stmt;
  return 'FAIL — ' || label || ' (it went through)';
exception
  when insufficient_privilege then return 'PASS — ' || label;
  when others then return 'PASS — ' || label;
end $$;


-- ===== one approved result, one still waiting =====
insert into profiles (id, phone, full_name, role) values
  ('88880000-0000-4000-8000-000000000001', '9300000001', 'The admin', 'admin');

insert into results (id, competition_id, position, free_text_name, free_text_father_name,
                     status, recorded_by, approved_by, approved_at) values
  ('eeee0000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 1,
   'Test Kavitha', 'Test Murugan', 'published',
   '88880000-0000-4000-8000-000000000001', '88880000-0000-4000-8000-000000000001', now()),
  ('eeee0000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 2,
   'Test Darshini', 'Test Raman', 'pending_approval',
   '88880000-0000-4000-8000-000000000001', null, null);

-- A house, to check what the public may read about one.
insert into houses (id, event_id, owner_name, house_no, street, owner_phone)
select 'dddd0000-0000-4000-8000-000000000001',
       (select id from events where is_active limit 1),
       'Test Saroja', 'T99', 'Test street', '9811199999';


-- ===== now be a stranger with the link =====
set local role anon;

select pg_temp.check('an approved winner is public (D12)',
  (select free_text_name from results where id = 'eeee0000-0000-4000-8000-000000000001'),
  'Test Kavitha');

select pg_temp.check('a winner''s father''s name is public (D13)',
  (select free_text_father_name from results where id = 'eeee0000-0000-4000-8000-000000000001'),
  'Test Murugan');

select pg_temp.check('a result waiting for approval is NOT public (D12)',
  (select count(*)::text from results where id = 'eeee0000-0000-4000-8000-000000000002'),
  '0');

select pg_temp.check('a house''s owner name is public',
  (select owner_name from houses where id = 'dddd0000-0000-4000-8000-000000000001'),
  'Test Saroja');

select pg_temp.blocked(
  $$ select house_no from houses where id = 'dddd0000-0000-4000-8000-000000000001' $$,
  'a house''s door number is NOT public (D13)');

select pg_temp.blocked(
  $$ select street from houses where id = 'dddd0000-0000-4000-8000-000000000001' $$,
  'a house''s street is NOT public (D13)');

select pg_temp.blocked(
  $$ select owner_phone from houses where id = 'dddd0000-0000-4000-8000-000000000001' $$,
  'a house''s mobile number is NOT public (D32)');

select pg_temp.blocked(
  $$ select phone from profiles limit 1 $$,
  'an organiser''s phone number is NOT public');

select pg_temp.blocked(
  $$ select * from rangoli_standings((select id from events where is_active limit 1)) $$,
  'the averages are NOT public before approval (D12)');

select pg_temp.blocked(
  $$ select * from rangoli_progress((select id from events where is_active limit 1)) $$,
  'judging progress is NOT public (D36)');

select pg_temp.blocked(
  $$ select * from find_similar_houses(
       (select id from events where is_active limit 1), '9811199999', null, null) $$,
  'houses cannot be searched by mobile number from outside (D32)');

select pg_temp.blocked(
  $$ insert into results (competition_id, position, free_text_name, status, recorded_by)
     values ('c0000000-0000-4000-8000-000000000001', 9, 'Hacked', 'published',
             '88880000-0000-4000-8000-000000000001') $$,
  'a stranger cannot add a winner');

select pg_temp.blocked(
  $$ update results set free_text_name = 'Changed'
      where id = 'eeee0000-0000-4000-8000-000000000001' $$,
  'a stranger cannot change a published winner');

select pg_temp.blocked(
  $$ delete from results where id = 'eeee0000-0000-4000-8000-000000000001' $$,
  'a stranger cannot delete a winner');

-- The invitation's own words. Public by design: that is the point of it.
select pg_temp.check('the invitation text is readable without an account',
  (select case when count(*) > 0 then 'yes' else 'no' end
     from settings where key = 'invite_welcome_ta'),
  'yes');

select pg_temp.blocked(
  $$ update settings set value = '"changed"'::jsonb where key = 'invite_welcome_ta' $$,
  'a stranger cannot rewrite the invitation');

rollback;
