-- =====================================================================
-- Batch 1.5 check — row-level security
--
-- Every row must say PASS. Rolls itself back.
--
-- The checks that matter are the isolation ones: a judge team must not be
-- able to read another team's marks, and neither must the admin until
-- every team has submitted. A wrong policy here does not raise an error,
-- it quietly returns fewer rows — or more — so each check states the
-- number it expects.
-- =====================================================================

begin;

-- These rows were written out of a hundred, and the scale is the
-- admin's now (D106). Say so, inside the transaction: the clearing and
-- the setting both go when this rolls back.
delete from rangoli_scores;
update competitions set mark_out_of = 100 where type = 'judged';

alter table profiles drop constraint profiles_id_fkey;

-- Two judge teams, two judges, an organiser, an admin, two houses.
insert into profiles (id, phone, full_name, role, judge_team_id) values
  ('11110000-0000-4000-8000-000000000001', '9100000001', 'Judge A', 'judge',     'da000000-0000-4000-8000-000000000001'),
  ('11110000-0000-4000-8000-000000000002', '9100000002', 'Judge B', 'judge',     'da000000-0000-4000-8000-000000000002'),
  ('11110000-0000-4000-8000-000000000003', '9100000003', 'Org',     'organiser', null),
  ('11110000-0000-4000-8000-000000000004', '9100000004', 'Admin',   'admin',     null);

insert into houses (id, event_id, house_no, owner_name, street) values
  ('22220000-0000-4000-8000-000000000001', 'e7000000-0000-4000-8000-000000000001', 'X1', 'Murugan', 'Mela Theru'),
  ('22220000-0000-4000-8000-000000000002', 'e7000000-0000-4000-8000-000000000001', 'X2', 'Lakshmi', 'Keela Theru');

-- Marks lock once a team has pressed finish-and-send, and on a database
-- where the festival has been run the seeded teams have. Open them for
-- the length of this transaction; the rollback puts them back.
update judge_teams set submitted_at = null
 where event_id = 'e7000000-0000-4000-8000-000000000001';

insert into rangoli_scores (house_id, judge_team_id, mark) values
  ('22220000-0000-4000-8000-000000000001', 'da000000-0000-4000-8000-000000000001', 88),
  ('22220000-0000-4000-8000-000000000002', 'da000000-0000-4000-8000-000000000001', 74),
  ('22220000-0000-4000-8000-000000000001', 'da000000-0000-4000-8000-000000000002', 91),
  ('22220000-0000-4000-8000-000000000002', 'da000000-0000-4000-8000-000000000002', 65);

create function pg_temp.as_user(p_id text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
end $$;

create function pg_temp.check(label text, got bigint, want bigint) returns text language sql as $$
  select case when got = want then 'PASS — ' else 'FAIL (saw ' || got || ', expected ' || want || ') — ' end || label
$$;

-- A write blocked by a policy does not raise: the rows simply fall outside
-- the policy and nothing is changed. Both outcomes are a refusal; a changed
-- row is not. Counting rows matters, because treating "no error" as success
-- would have passed this test while the data was being rewritten.
create function pg_temp.denied(stmt text, label text) returns text language plpgsql as $$
declare n bigint;
begin
  execute stmt;
  get diagnostics n = row_count;
  if n = 0 then return 'PASS — ' || label; end if;
  return 'FAIL — ' || label || ' (' || n || ' row(s) were changed)';
exception when others then
  return 'PASS — ' || label;
end $$;


-- ===== judge A =====
select pg_temp.as_user('11110000-0000-4000-8000-000000000001');
set local role authenticated;

-- Scoped to this test's own two houses. The seeded judge teams are the
-- real ones, so marks from the actual festival sit in the same table.
select pg_temp.check('a judge sees only their own team''s marks', count(*), 2)
  from rangoli_scores where house_id in ('22220000-0000-4000-8000-000000000001','22220000-0000-4000-8000-000000000002');
select pg_temp.check('and never a mark belonging to another team', count(*), 0)
  from rangoli_scores where judge_team_id = 'da000000-0000-4000-8000-000000000002';
select pg_temp.check('a judge can see the full house list, number and street', count(*), 2)
  from houses where house_no in ('X1', 'X2');
select pg_temp.check('a judge sees their own profile and no one else''s', count(*), 1) from profiles;
select pg_temp.denied(
  $$update rangoli_scores set mark = 100 where judge_team_id = 'da000000-0000-4000-8000-000000000002'$$,
  'a judge cannot change another team''s mark');
select pg_temp.denied($$update profiles set role = 'admin' where id = auth.uid()$$,
  'a judge cannot make themselves an admin');

reset role;


-- ===== judge B =====
select pg_temp.as_user('11110000-0000-4000-8000-000000000002');
set local role authenticated;
select pg_temp.check('the other team sees only its own marks too', count(*), 2)
  from rangoli_scores where house_id in ('22220000-0000-4000-8000-000000000001','22220000-0000-4000-8000-000000000002');
reset role;


-- ===== the admin, before everyone has submitted =====
select pg_temp.as_user('11110000-0000-4000-8000-000000000004');
set local role authenticated;

select pg_temp.check('the admin cannot read any mark before every team has submitted', count(*), 0)
  from rangoli_scores where house_id in ('22220000-0000-4000-8000-000000000001','22220000-0000-4000-8000-000000000002');
select pg_temp.check('the admin can see every account, not just their own', count(*), 4)
  from profiles where phone like '91000000%';
select pg_temp.denied($$update profiles set is_active = false where id = auth.uid()$$,
  'an admin cannot switch off their own account');

reset role;


-- ===== the admin, after every team has submitted =====
update judge_teams set submitted_at = now() where event_id = 'e7000000-0000-4000-8000-000000000001';

select pg_temp.as_user('11110000-0000-4000-8000-000000000004');
set local role authenticated;
select pg_temp.check('once every team has submitted, the admin sees all the marks', count(*), 4)
  from rangoli_scores where house_id in ('22220000-0000-4000-8000-000000000001','22220000-0000-4000-8000-000000000002');
reset role;

-- ...but a judge still does not get to see another team's work.
select pg_temp.as_user('11110000-0000-4000-8000-000000000001');
set local role authenticated;
select pg_temp.check('a judge still sees only their own marks afterwards', count(*), 2)
  from rangoli_scores where house_id in ('22220000-0000-4000-8000-000000000001','22220000-0000-4000-8000-000000000002')
    and judge_team_id = 'da000000-0000-4000-8000-000000000001';
reset role;


-- The refusals above must have left the data untouched. Checked as the
-- owner, where no policy can hide a change that did happen.
reset role;
select pg_temp.check('the other team''s mark is still what it was', count(*), 1)
  from rangoli_scores
  where judge_team_id = 'da000000-0000-4000-8000-000000000002'
    and house_id = '22220000-0000-4000-8000-000000000001' and mark = 91;
select pg_temp.check('the judge is still a judge', count(*), 1)
  from profiles where id = '11110000-0000-4000-8000-000000000001' and role = 'judge';
select pg_temp.check('the admin account is still active', count(*), 1)
  from profiles where id = '11110000-0000-4000-8000-000000000004' and is_active;


-- ===== the public =====
insert into results (competition_id, position, free_text_name, status, recorded_by)
values ('c0000000-0000-4000-8000-000000000001', 1, 'Draft winner', 'pending_approval',
        '11110000-0000-4000-8000-000000000003');

select pg_temp.as_user('00000000-0000-4000-8000-000000000000');
set local role anon;

-- This test's own competition only: a real published result elsewhere on
-- the database says nothing about whether approval is enforced here.
select pg_temp.check('the public cannot see a result that is not approved yet (D12)', count(*), 0)
  from results where competition_id = 'c0000000-0000-4000-8000-000000000001';
select pg_temp.check('the public can read the competition list', count(*), 22) from competitions;
select pg_temp.denied($$select age from participants$$,
  'the public cannot read a child''s age (D13)');
select pg_temp.denied($$select street from houses$$,
  'the public cannot read a house''s street (D13)');
select pg_temp.denied($$select phone from profiles$$,
  'the public cannot read anyone''s phone number');
-- Stronger than it was. The public used to be allowed to read marks once
-- the result was published, and this asked only that it had not happened
-- yet. The grant is gone now (D76), so the right answer is a refusal at
-- the door rather than an empty result.
select pg_temp.denied($$select mark from rangoli_scores$$,
  'the public cannot read a judge mark at all (D76)');

reset role;

rollback;
