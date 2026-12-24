-- Household isolation: a member of household A can never reach household B's rows.
begin;
select plan(30);

set local role postgres;
insert into orgs (id, name, created_by) values
  ('11111111-1111-1111-1111-111111111111','Home A','userA'),
  ('22222222-2222-2222-2222-222222222222','Home B','userB');
insert into memberships (org_id, user_id, role, created_by) values
  ('11111111-1111-1111-1111-111111111111','userA','owner','userA'),
  ('11111111-1111-1111-1111-111111111111','memberA','member','userA'),
  ('22222222-2222-2222-2222-222222222222','userB','owner','userB');
insert into plants (id, org_id, name, created_by) values
  ('aaaaaaaa-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','Ivy A','userA'),
  ('bbbbbbbb-0000-0000-0000-000000000001','22222222-2222-2222-2222-222222222222','Ivy B','userB');
insert into care_plans (org_id, plant_id, task_type, summer_days, winter_days, start_on, created_by) values
  ('11111111-1111-1111-1111-111111111111','aaaaaaaa-0000-0000-0000-000000000001','water',5,7,'2026-12-23','userA'),
  ('22222222-2222-2222-2222-222222222222','bbbbbbbb-0000-0000-0000-000000000001','water',5,7,'2026-12-23','userB');
insert into fertilisers (id, org_id, name, created_by) values
  ('aaaaaaaa-0000-0000-0000-0000000000f1','11111111-1111-1111-1111-111111111111','Feed A','userA'),
  ('bbbbbbbb-0000-0000-0000-0000000000f1','22222222-2222-2222-2222-222222222222','Feed B','userB');
insert into plant_jobs (org_id, plant_id, label, created_by) values
  ('11111111-1111-1111-1111-111111111111','aaaaaaaa-0000-0000-0000-000000000001','Job A','userA'),
  ('22222222-2222-2222-2222-222222222222','bbbbbbbb-0000-0000-0000-000000000001','Job B','userB');
insert into care_events (org_id, plant_id, task_type, done_on, created_by) values
  ('11111111-1111-1111-1111-111111111111','aaaaaaaa-0000-0000-0000-000000000001','water','2026-12-23','userA'),
  ('22222222-2222-2222-2222-222222222222','bbbbbbbb-0000-0000-0000-000000000001','water','2026-12-23','userB');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"userA"}', true);

-- Read
select is((select count(*)::int from orgs), 1, 'userA sees only their household');
select is((select count(*)::int from memberships), 2, 'userA sees only their household memberships');
select is((select count(*)::int from plants), 1, 'userA sees only their plants');
select is((select count(*)::int from care_plans), 1, 'userA sees only their care plans');
select is((select count(*)::int from fertilisers), 1, 'userA sees only their fertilisers');
select is((select count(*)::int from plant_jobs), 1, 'userA sees only their jobs');
select is((select count(*)::int from care_events), 1, 'userA sees only their log');

-- Insert
select throws_ok(
  $$ insert into plants (org_id, name) values ('22222222-2222-2222-2222-222222222222','hack') $$,
  '42501', NULL, 'cannot add a plant to household B');
select throws_ok(
  $$ insert into care_events (org_id, plant_id, task_type, done_on)
     values ('22222222-2222-2222-2222-222222222222','bbbbbbbb-0000-0000-0000-000000000001','water','2026-12-23') $$,
  '42501', NULL, 'cannot log care in household B');
select throws_ok(
  $$ insert into care_events (org_id, plant_id, task_type, done_on)
     values ('11111111-1111-1111-1111-111111111111','bbbbbbbb-0000-0000-0000-000000000001','water','2026-12-23') $$,
  '23503', NULL, 'cannot attach own log entry to household B''s plant');
select throws_ok(
  $$ insert into plants (org_id, name, created_by) values ('11111111-1111-1111-1111-111111111111','x','userB') $$,
  '42501', NULL, 'cannot pretend someone else created a row');

select throws_ok(
  $$ insert into fertilisers (org_id, name) values ('22222222-2222-2222-2222-222222222222','hack') $$,
  '42501', NULL, 'cannot add a fertiliser to household B');
select throws_ok(
  $$ insert into care_plans (org_id, plant_id, task_type, summer_days, winter_days, start_on, fertiliser_id)
     values ('11111111-1111-1111-1111-111111111111','aaaaaaaa-0000-0000-0000-000000000001','fertilise',30,30,'2027-03-01','bbbbbbbb-0000-0000-0000-0000000000f1') $$,
  '23503', NULL, 'cannot use household B''s fertiliser');

-- Household takeover: the hole in the starter's original policy.
select throws_ok(
  $$ insert into memberships (org_id, user_id, role) values ('22222222-2222-2222-2222-222222222222','userA','owner') $$,
  '42501', NULL, 'cannot make yourself an owner of household B');
select throws_ok(
  $$ insert into memberships (org_id, user_id, role) values ('22222222-2222-2222-2222-222222222222','userA','member') $$,
  '42501', NULL, 'cannot join household B uninvited');

-- Update and delete
update plants set name = 'hacked' where org_id = '22222222-2222-2222-2222-222222222222';
update fertilisers set name = 'hacked' where org_id = '22222222-2222-2222-2222-222222222222';
update care_events set deleted_at = now() where org_id = '22222222-2222-2222-2222-222222222222';
update orgs set name = 'hacked' where id = '22222222-2222-2222-2222-222222222222';
select throws_like(
  $$ update plants set org_id = '22222222-2222-2222-2222-222222222222' $$, '%immutable%', 'org_id cannot be changed');
select throws_ok($$ delete from plants $$, '42501', NULL, 'hard deletes are refused');
select throws_ok($$ delete from fertilisers $$, '42501', NULL, 'also for fertilisers');

-- A plain member can log care but not manage the household.
select set_config('request.jwt.claims', '{"sub":"memberA"}', true);
select lives_ok(
  $$ insert into care_events (org_id, plant_id, task_type, done_on)
     values ('11111111-1111-1111-1111-111111111111','aaaaaaaa-0000-0000-0000-000000000001','water','2026-12-24') $$,
  'a member can log care');
select throws_ok(
  $$ insert into memberships (org_id, user_id, role) values ('11111111-1111-1111-1111-111111111111','friend','owner') $$,
  '42501', NULL, 'a member cannot add an owner');
select throws_ok(
  $$ update memberships set role = 'owner' where user_id = 'memberA' $$,
  '42501', NULL, 'nobody changes memberships directly');
update orgs set name = 'renamed' where id = '11111111-1111-1111-1111-111111111111';

-- Someone removed from a household loses access at once.
set local role postgres;
select is((select role from memberships where user_id = 'memberA'), 'member', 'a member cannot promote themselves');
select is((select name from orgs where id = '11111111-1111-1111-1111-111111111111'), 'Home A', 'a member cannot rename the household');
select is((select name from plants where id = 'bbbbbbbb-0000-0000-0000-000000000001'), 'Ivy B', 'household B''s plant is unchanged');
select is((select name from fertilisers where id = 'bbbbbbbb-0000-0000-0000-0000000000f1'), 'Feed B', 'household B''s fertiliser is unchanged');
select is((select count(*)::int from care_events where org_id = '22222222-2222-2222-2222-222222222222' and deleted_at is null), 1, 'household B''s log is unchanged');
select is((select name from orgs where id = '22222222-2222-2222-2222-222222222222'), 'Home B', 'household B''s name is unchanged');
update memberships set deleted_at = now() where user_id = 'memberA';
set local role authenticated;
select is((select count(*)::int from plants), 0, 'a removed member sees nothing');

-- create_org makes the caller the owner.
select set_config('request.jwt.claims', '{"sub":"userC"}', true);
select lives_ok($$ select create_org('Home C') $$, 'a new user can create a household');
select is((select role from memberships where user_id = 'userC'), 'owner', 'and becomes its owner');

select * from finish();
rollback;
