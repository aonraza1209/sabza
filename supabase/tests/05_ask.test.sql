-- Questions to the AI: members only read them, and the monthly limit can't be got around.
begin;
select plan(27);

set local role postgres;
insert into orgs (id, name, created_by) values
  ('11111111-1111-1111-1111-111111111111','Home A','userA'),
  ('22222222-2222-2222-2222-222222222222','Home B','userB');
insert into memberships (org_id, user_id, role, created_by) values
  ('11111111-1111-1111-1111-111111111111','userA','owner','userA'),
  ('22222222-2222-2222-2222-222222222222','userB','owner','userB');
insert into plants (id, org_id, name, created_by) values
  ('aaaaaaaa-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','Ivy A','userA'),
  ('aaaaaaaa-0000-0000-0000-000000000002','11111111-1111-1111-1111-111111111111','Lily A','userA'),
  ('bbbbbbbb-0000-0000-0000-000000000001','22222222-2222-2222-2222-222222222222','Ivy B','userB');

-- A short way to ask, as the Edge Function does.
create function pg_temp.ask(n int, plant text, who text, photo text default null, reserve numeric default 1)
returns text language sql as $$
  select start_question(('cccccccc-0000-0000-0000-00000000000' || n)::uuid, plant::uuid, who, 'Why?', photo, reserve)
$$;

set local role service_role;
select is(pg_temp.ask(1,'aaaaaaaa-0000-0000-0000-000000000001','userA'), 'not_open', 'closed until the household is let in');
set local role postgres;
insert into ai_access (org_id, monthly_limit_usd) values
  ('11111111-1111-1111-1111-111111111111', 2),
  ('22222222-2222-2222-2222-222222222222', 2);
insert into plant_questions (id, org_id, plant_id, question, cost_usd, created_by, created_at) values
  ('dddddddd-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','aaaaaaaa-0000-0000-0000-000000000001','Old',2,'userA', date_trunc('month', now(), 'UTC') - interval '1 second');

set local role service_role;
select is(pg_temp.ask(1,'aaaaaaaa-0000-0000-0000-000000000001','userA'), 'ok', 'last month''s cost doesn''t count');
select is(pg_temp.ask(1,'aaaaaaaa-0000-0000-0000-000000000001','userA'), 'asking', 'the same question is asked once');
select is(pg_temp.ask(1,'aaaaaaaa-0000-0000-0000-000000000002','userA'), 'not_found', 'its id can''t be used for another plant');
select is(pg_temp.ask(1,'bbbbbbbb-0000-0000-0000-000000000001','userB'), 'not_found', 'nor by another household');
select is(pg_temp.ask(2,'bbbbbbbb-0000-0000-0000-000000000001','userA'), 'not_found', 'nobody asks about another household''s plant');
select is(pg_temp.ask(2,'aaaaaaaa-0000-0000-0000-000000000001','userA','22222222-2222-2222-2222-222222222222/bbbbbbbb-0000-0000-0000-000000000001/bbbbbbbb-0000-0000-0000-000000000002.jpg'), 'not_found', 'nor with its photo');
select is(pg_temp.ask(2,'aaaaaaaa-0000-0000-0000-000000000001','userA','11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000002/aaaaaaaa-0000-0000-0000-000000000003.jpg'), 'not_found', 'nor with another plant''s photo');
select is(pg_temp.ask(2,'aaaaaaaa-0000-0000-0000-000000000001','userA', null, 1.01), 'limit', 'money set aside counts towards the limit');
select lives_ok($$ select finish_question('cccccccc-0000-0000-0000-000000000001', '{"answer":"x"}', 0.05) $$, 'the answer is saved');
select is(pg_temp.ask(1,'aaaaaaaa-0000-0000-0000-000000000001','userA'), 'answered', 'asking again finds it');
select is(pg_temp.ask(2,'aaaaaaaa-0000-0000-0000-000000000001','userA', null, 1.95), 'ok', 'the real cost replaces what was set aside');
select lives_ok($$ select finish_question('cccccccc-0000-0000-0000-000000000002', null, null) $$, 'a question can fail without a known cost');
select is(pg_temp.ask(3,'aaaaaaaa-0000-0000-0000-000000000001','userA', null, 0.01), 'limit', 'and then the money stays set aside');
select lives_ok($$ select finish_question('cccccccc-0000-0000-0000-000000000001', null, 0) $$, 'finishing twice is harmless');
select is((select status || cost_usd from plant_questions where id = 'cccccccc-0000-0000-0000-000000000001'), 'answered0.05000', 'and changes nothing');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"userA"}', true);
select is((select count(*)::int from plant_questions), 3, 'members see their household''s questions');
select throws_ok($$ insert into plant_questions (id, org_id, plant_id, question, cost_usd, created_by) values (gen_random_uuid(),'11111111-1111-1111-1111-111111111111','aaaaaaaa-0000-0000-0000-000000000001','x',0,'userA') $$, '42501', NULL, 'but cannot add one');
select throws_ok($$ update plant_questions set cost_usd = 0 $$, '42501', NULL, 'nor change what it cost');
select throws_ok($$ update ai_access set monthly_limit_usd = 999 $$, '42501', NULL, 'nor raise their limit');
select throws_ok($$ insert into ai_access (org_id) values ('11111111-1111-1111-1111-111111111111') $$, '42501', NULL, 'nor let themselves in');
select throws_ok($$ select start_question(gen_random_uuid(),'aaaaaaaa-0000-0000-0000-000000000001','userA','x',null,0) $$, '42501', NULL, 'nor call the function''s own steps');
select throws_ok($$ select finish_question('cccccccc-0000-0000-0000-000000000001',null,0) $$, '42501', NULL, 'either of them');
select lives_ok($$ update plant_questions set deleted_at = now() where id = 'cccccccc-0000-0000-0000-000000000002' $$, 'a member can delete a question');

select set_config('request.jwt.claims', '{"sub":"userB"}', true);
select is((select count(*)::int from plant_questions), 0, 'household B sees none of them');
update plant_questions set deleted_at = now();
select is((select count(*)::int from ai_access), 1, 'and only its own limit');

set local role service_role;
select is(pg_temp.ask(3,'aaaaaaaa-0000-0000-0000-000000000001','userA', null, 0.01), 'limit', 'a deleted question still counts');

select * from finish();
rollback;
