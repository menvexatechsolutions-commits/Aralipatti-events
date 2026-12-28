-- =====================================================================
-- Phase 3 check — recording, approving and correcting a result
--
-- Every row must say PASS. Rolls itself back, so it can be run against
-- the live database without leaving a winner behind.
-- =====================================================================

begin;

alter table profiles drop constraint profiles_id_fkey;

insert into profiles (id, phone, full_name, role) values
  ('55550000-0000-4000-8000-000000000001', '9500000001', 'Organiser A', 'organiser'),
  ('55550000-0000-4000-8000-000000000002', '9500000002', 'Organiser B', 'organiser'),
  ('55550000-0000-4000-8000-000000000003', '9500000003', 'The admin',   'admin');

-- Two competitions, one for each organiser, so "not yours" is a real case.
update competitions set organiser_id = '55550000-0000-4000-8000-000000000001'
 where id = 'c0000000-0000-4000-8000-000000000001';
update competitions set organiser_id = '55550000-0000-4000-8000-000000000002'
 where id = 'c0000000-0000-4000-8000-000000000002';

create function pg_temp.check(label text, got bigint, want bigint) returns text language sql as $$
  select case when got = want then 'PASS — ' else 'FAIL (saw ' || got || ', expected ' || want || ') — ' end || label
$$;

create function pg_temp.refused(stmt text, label text) returns text language plpgsql as $$
declare n bigint;
begin
  execute stmt;
  get diagnostics n = row_count;
  if n = 0 then return 'PASS — ' || label; end if;
  return 'FAIL — ' || label || ' (' || n || ' row(s) went through)';
exception when others then
  return 'PASS — ' || label;
end $$;

create function pg_temp.allowed(stmt text, label text) returns text language plpgsql as $$
declare n bigint;
begin
  execute stmt;
  get diagnostics n = row_count;
  if n > 0 then return 'PASS — ' || label; end if;
  return 'FAIL — ' || label || ' (nothing changed)';
exception when others then
  return 'FAIL — ' || label || ' (' || sqlerrm || ')';
end $$;

create function pg_temp.as_user(p_id text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
end $$;


-- ===== the organiser records winners =====
select pg_temp.as_user('55550000-0000-4000-8000-000000000001');
set local role authenticated;

select pg_temp.allowed($$
  insert into results (competition_id, position, free_text_name, free_text_father_name, status, recorded_by)
  values ('c0000000-0000-4000-8000-000000000001', 1, 'Kavitha', 'Murugan', 'pending_approval',
          '55550000-0000-4000-8000-000000000001')
$$, 'an organiser can record a winner for their own competition');

select pg_temp.refused($$
  insert into results (competition_id, position, free_text_name, status, recorded_by)
  values ('c0000000-0000-4000-8000-000000000002', 1, 'Nobody', 'pending_approval',
          '55550000-0000-4000-8000-000000000001')
$$, 'but not for a competition that is not theirs');

select pg_temp.refused($$
  insert into results (competition_id, position, free_text_name, status, recorded_by, approved_by, approved_at)
  values ('c0000000-0000-4000-8000-000000000001', 2, 'Self published', 'published',
          '55550000-0000-4000-8000-000000000001', '55550000-0000-4000-8000-000000000001', now())
$$, 'an organiser cannot publish their own result');

select pg_temp.refused($$
  insert into results (competition_id, position, free_text_name, status, recorded_by)
  values ('c0000000-0000-4000-8000-000000000001', 9, 'Ninth place', 'pending_approval',
          '55550000-0000-4000-8000-000000000001')
$$, 'a place beyond the competition cap is still refused');

reset role;


-- ===== the public, before approval =====
select pg_temp.as_user('00000000-0000-4000-8000-000000000000');
set local role anon;
-- Scoped to this test's own competition. Counting every published row on
-- the database would fail the moment a real result went out, which says
-- nothing about whether approval is enforced.
select pg_temp.check('nothing is public before the admin approves it (D12)', count(*), 0)
  from results where competition_id = 'c0000000-0000-4000-8000-000000000001';
reset role;


-- ===== the admin approves =====
select pg_temp.as_user('55550000-0000-4000-8000-000000000003');
set local role authenticated;

select pg_temp.allowed($$
  update results
     set status = 'published',
         approved_by = '55550000-0000-4000-8000-000000000003',
         approved_at = now()
   where competition_id = 'c0000000-0000-4000-8000-000000000001'
     and status = 'pending_approval'
$$, 'the admin approves them');

reset role;

select pg_temp.as_user('00000000-0000-4000-8000-000000000000');
set local role anon;
select pg_temp.check('now the public can see the winner', count(*), 1)
  from results where free_text_name = 'Kavitha';
reset role;


-- ===== corrections =====
select pg_temp.as_user('55550000-0000-4000-8000-000000000001');
set local role authenticated;
select pg_temp.refused($$
  update results set free_text_name = 'Changed'
   where competition_id = 'c0000000-0000-4000-8000-000000000001'
$$, 'the organiser cannot touch a result once it is published');
reset role;

select pg_temp.as_user('55550000-0000-4000-8000-000000000003');
set local role authenticated;

select pg_temp.refused($$
  update results set free_text_name = 'Kavitha M' where free_text_name = 'Kavitha'
$$, 'even the admin cannot change a published result without a reason (D5)');

select pg_temp.allowed($$
  update results
     set free_text_name = 'Kavitha M', correction_reason = 'Spelt wrong on the sheet'
   where free_text_name = 'Kavitha'
$$, 'with a reason, the correction goes through');

reset role;

select pg_temp.check('the audit log kept the reason and the old name', count(*), 1)
  from audit_log
 where entity = 'results'
   and reason = 'Spelt wrong on the sheet'
   and before ->> 'free_text_name' = 'Kavitha'
   and after ->> 'free_text_name' = 'Kavitha M';

rollback;
