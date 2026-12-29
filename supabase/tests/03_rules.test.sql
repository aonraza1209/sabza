-- The database refuses entries the care rules don't allow.
begin;
select plan(16);
set local role postgres;
insert into orgs (id, name, created_by) values ('44444444-4444-4444-4444-444444444444','Home D','userD');
insert into memberships (org_id, user_id, role, created_by) values ('44444444-4444-4444-4444-444444444444','userD','owner','userD');
insert into plants (id, org_id, name, created_by) values
  ('dddddddd-0000-0000-0000-000000000001','44444444-4444-4444-4444-444444444444','One','userD'),
  ('dddddddd-0000-0000-0000-000000000002','44444444-4444-4444-4444-444444444444','Two','userD');
insert into care_plans (id, org_id, plant_id, task_type, summer_days, winter_days, start_on, created_by) values
  ('dddddddd-0000-0000-0000-0000000000a1','44444444-4444-4444-4444-444444444444','dddddddd-0000-0000-0000-000000000001','water',5,7,'2026-12-23','userD');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"userD"}', true);

prepare ev(text, text) as insert into care_events (org_id, plant_id, task_type, outcome, done_on)
  values ('44444444-4444-4444-4444-444444444444','dddddddd-0000-0000-0000-000000000001',$1,$2,'2026-12-23');
select lives_ok($$ execute ev('water','still_wet') $$, 'soil can be still wet');
select throws_ok($$ execute ev('prune','still_wet') $$, '23514', NULL, 'only watering can be still wet');
select throws_ok($$ execute ev('job','done') $$, '23514', NULL, 'a job entry must name its job');
select throws_ok(
  $$ insert into care_plans (org_id, plant_id, task_type, summer_days, winter_days, start_on)
     values ('44444444-4444-4444-4444-444444444444','dddddddd-0000-0000-0000-000000000001','water',5,7,'2026-12-23') $$,
  '23505', NULL, 'one live watering plan per plant');
select throws_ok(
  $$ insert into care_plans (org_id, plant_id, task_type, summer_days, winter_days, start_on)
     values ('44444444-4444-4444-4444-444444444444','dddddddd-0000-0000-0000-000000000001','custom',5,7,'2026-12-23') $$,
  '23514', NULL, 'a custom task needs a name');
select throws_ok(
  $$ insert into care_plans (org_id, plant_id, task_type, summer_days, winter_days, start_on)
     values ('44444444-4444-4444-4444-444444444444','dddddddd-0000-0000-0000-000000000002','water',0,7,'2026-12-23') $$,
  '23514', NULL, 'an interval is at least one day');
select throws_ok(
  $$ insert into care_events (org_id, plant_id, care_plan_id, task_type, done_on)
     values ('44444444-4444-4444-4444-444444444444','dddddddd-0000-0000-0000-000000000002','dddddddd-0000-0000-0000-0000000000a1','water','2026-12-23') $$,
  '23503', NULL, 'an entry cannot use another plant''s plan');
select set_config('request.jwt.claims', '{"sub":"newcomer"}', true);
select throws_ok($$ select create_org('x', 'Mars/Base') $$, '23514', NULL, 'the time zone must be real');
select set_config('request.jwt.claims', '{"sub":"userD"}', true);
select lives_ok(
  $$ insert into care_plans (org_id, plant_id, task_type, summer_days, winter_days, start_on, feed_strength, feed_ml)
     values ('44444444-4444-4444-4444-444444444444','dddddddd-0000-0000-0000-000000000001','fertilise',49,49,'2027-03-01',25,300) $$,
  'a feeding plan has a strength and an amount');
select throws_ok($$ update care_plans set feed_strength = 101 where task_type = 'fertilise' $$, '23514', NULL, 'never stronger than the label');
select throws_ok($$ update care_plans set feed_strength = 50 where task_type = 'water' $$, '23514', NULL, 'only feeding plans have a strength');
select throws_ok(
  $$ insert into fertilisers (org_id, name, label_dose) values ('44444444-4444-4444-4444-444444444444','Feed',0) $$,
  '23514', NULL, 'a dose is more than nothing');
select lives_ok($$ update plants set light = 'low', light_best = 'bright', light_lowest = 'medium', light_strongest = 'bright', light_tip = 'Turn it' where name = 'One' $$, 'a plant has a spot and its own light needs');
select throws_ok($$ update plants set light = 'dark' where name = 'One' $$, '23514', NULL, 'only the four light levels');
select throws_ok($$ update plants set light_lowest = null where name = 'One' $$, '23514', NULL, 'light needs are set together');
select throws_ok($$ update plants set light_lowest = 'direct' where name = 'One' $$, '23514', NULL, 'the darkest is never brighter than the best');
select * from finish();
rollback;
