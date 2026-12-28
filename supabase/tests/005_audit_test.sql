-- =====================================================================
-- Batch 1.6 check — the audit log
--
-- Every row must say PASS. Rolls itself back.
-- =====================================================================

begin;

alter table profiles drop constraint profiles_id_fkey;

insert into profiles (id, phone, full_name, role) values
  ('33330000-0000-4000-8000-000000000001', '9200000001', 'Org',   'organiser'),
  ('33330000-0000-4000-8000-000000000002', '9200000002', 'Admin', 'admin');

create function pg_temp.check(label text, got bigint, want bigint) returns text language sql as $$
  select case when got = want then 'PASS — ' else 'FAIL (saw ' || got || ', expected ' || want || ') — ' end || label
$$;

create function pg_temp.refused(stmt text, label text) returns text language plpgsql as $$
declare n bigint;
begin
  execute stmt;
  get diagnostics n = row_count;
  return 'FAIL — ' || label || ' (it went through, ' || n || ' row(s))';
exception when others then
  return 'PASS — ' || label;
end $$;

do $$ begin perform set_config('request.jwt.claims',
  '{"sub":"33330000-0000-4000-8000-000000000001","role":"authenticated"}', true); end $$;


-- ===== an ordinary entry =====
insert into results (id, competition_id, position, free_text_name, status, recorded_by)
values ('44440000-0000-4000-8000-000000000001',
        'c0000000-0000-4000-8000-000000000001', 1, 'Kavitha', 'pending_approval',
        '33330000-0000-4000-8000-000000000001');

select pg_temp.check('recording a winner writes an audit entry', count(*), 1)
  from audit_log where entity = 'results' and action = 'insert'
    and entity_id = '44440000-0000-4000-8000-000000000001';

select pg_temp.check('the entry names who did it', count(*), 1)
  from audit_log
  where entity = 'results' and actor_id = '33330000-0000-4000-8000-000000000001';

select pg_temp.check('the entry keeps what the row became', count(*), 1)
  from audit_log where entity = 'results' and after ->> 'free_text_name' = 'Kavitha';


-- ===== publishing, then correcting =====
do $$ begin perform set_config('request.jwt.claims',
  '{"sub":"33330000-0000-4000-8000-000000000002","role":"authenticated"}', true); end $$;

update results
   set status = 'published',
       approved_by = '33330000-0000-4000-8000-000000000002',
       approved_at = now()
 where id = '44440000-0000-4000-8000-000000000001';

select pg_temp.check('approving is recorded too', count(*), 1)
  from audit_log where entity = 'results' and action = 'update'
    and entity_id = '44440000-0000-4000-8000-000000000001';

select pg_temp.refused(
  $$update results set free_text_name = 'Someone else'
     where id = '44440000-0000-4000-8000-000000000001'$$,
  'a published result cannot be changed without a reason (D5)');

select pg_temp.refused(
  $$update results set free_text_name = 'Someone else', correction_reason = '   '
     where id = '44440000-0000-4000-8000-000000000001'$$,
  'a blank reason is not a reason');

update results
   set free_text_name = 'Kavitha M', correction_reason = 'Name was spelt wrong on the sheet'
 where id = '44440000-0000-4000-8000-000000000001';

select pg_temp.check('a correction with a reason is allowed, and the reason is kept', count(*), 1)
  from audit_log
  where entity = 'results' and reason = 'Name was spelt wrong on the sheet';

select pg_temp.check('the entry keeps what the row was before the correction', count(*), 1)
  from audit_log
  where entity = 'results' and before ->> 'free_text_name' = 'Kavitha'
    and after ->> 'free_text_name' = 'Kavitha M';

select pg_temp.refused(
  $$delete from results where id = '44440000-0000-4000-8000-000000000001'$$,
  'a published result cannot be deleted at all');


-- ===== the log cannot be rewritten, even by the owner =====
select pg_temp.refused($$update audit_log set reason = 'nothing to see'$$,
  'an audit entry cannot be edited');
select pg_temp.refused($$delete from audit_log$$,
  'an audit entry cannot be deleted');


-- ===== roles are logged; sign-in noise is not =====
update profiles set role = 'admin' where id = '33330000-0000-4000-8000-000000000001';
select pg_temp.check('changing someone''s role is recorded', count(*), 1)
  from audit_log
  where entity = 'profiles' and before ->> 'role' = 'organiser' and after ->> 'role' = 'admin';

do $$ begin perform auth_record_failure('9200000002'); end $$;
select pg_temp.check('a wrong PIN does not clutter the log', count(*), 0)
  from audit_log
  where entity = 'profiles' and after ->> 'failed_attempts' = '1';

rollback;
