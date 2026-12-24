-- New plants from a photo: members only read the requests, and they share the limit with questions.
begin;
select plan(23);

set local role postgres;
insert into orgs (id, name, created_by) values
  ('11111111-1111-1111-1111-111111111111','Home A','userA'),
  ('22222222-2222-2222-2222-222222222222','Home B','userB');
insert into memberships (org_id, user_id, role, created_by) values
  ('11111111-1111-1111-1111-111111111111','userA','owner','userA'),
  ('22222222-2222-2222-2222-222222222222','userB','owner','userB');
insert into plants (id, org_id, name, created_by) values
  ('aaaaaaaa-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','Ivy A','userA');

-- Short ways to ask, as the Edge Functions do.
create function pg_temp.draft(n int, who text, reserve numeric default 1, step text default 'identify',
  org uuid default '11111111-1111-1111-1111-111111111111') returns text language sql as $$
  select start_draft(('cccccccc-0000-0000-0000-00000000000' || n)::uuid, org, who, step, reserve) ->> 'status'
$$;
create function pg_temp.ask(n int, reserve numeric) returns text language sql as $$
  select start_question(('dddddddd-0000-0000-0000-00000000000' || n)::uuid, 'aaaaaaaa-0000-0000-0000-000000000001', 'userA', 'Why?', null, reserve)
$$;

set local role service_role;
select is(pg_temp.draft(1,'userA'), 'not_open', 'closed until the household is let in');
set local role postgres;
insert into ai_access (org_id, monthly_limit_usd) values
  ('11111111-1111-1111-1111-111111111111', 2),
  ('22222222-2222-2222-2222-222222222222', 2);
insert into ai_drafts (id, org_id, step, cost_usd, created_by, created_at) values
  ('eeeeeeee-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','plan',2,'userA', date_trunc('month', now(), 'UTC') - interval '1 second');

set local role service_role;
select is(pg_temp.draft(1,'userB'), 'not_found', 'nobody asks for another household');
select is(pg_temp.draft(1,'userA'), 'ok', 'last month''s cost doesn''t count');
select is(pg_temp.draft(1,'userA'), 'asking', 'the same request is made once');
select is(pg_temp.draft(1,'userA', 1, 'plan'), 'not_found', 'its id can''t be used for another step');
select is(pg_temp.draft(1,'userB', 1, 'identify', '22222222-2222-2222-2222-222222222222'), 'not_found', 'nor by another household');
select is(pg_temp.ask(1, 1.01), 'limit', 'a photo counts towards the limit for questions');
select is(pg_temp.ask(1, 0.5), 'ok', 'a question fits in what is left');
select is(pg_temp.draft(2,'userA', 0.51), 'limit', 'and counts towards the limit for photos');
select lives_ok($$ select finish_draft('cccccccc-0000-0000-0000-000000000001', '{"matches":[]}', 0.05) $$, 'the result is saved');
select is(start_draft('cccccccc-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'userA', 'identify', 1),
  '{"status":"answered","result":{"matches":[]}}'::jsonb, 'asking again finds it');
select is(pg_temp.draft(2,'userA', 1.45), 'ok', 'the real cost replaces what was set aside');
select lives_ok($$ select finish_draft('cccccccc-0000-0000-0000-000000000002', null, null) $$, 'a request can fail without a known cost');
select is(pg_temp.draft(3,'userA', 0.01), 'limit', 'and then the money stays set aside');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"userA"}', true);
select is((select count(*)::int from ai_drafts), 3, 'a member sees their household''s requests');
select throws_ok($$ update ai_drafts set cost_usd = 0 $$, '42501', NULL, 'but can''t make them cheaper');
select throws_ok($$ insert into ai_drafts (id, org_id, step, cost_usd, created_by) values (gen_random_uuid(), '11111111-1111-1111-1111-111111111111', 'plan', 0, 'userA') $$, '42501', NULL, 'or add one');
select throws_ok($$ select start_draft(gen_random_uuid(), '11111111-1111-1111-1111-111111111111', 'userA', 'plan', 0) $$, '42501', NULL, 'or start one');
select throws_ok($$ select finish_draft('cccccccc-0000-0000-0000-000000000001', null, 0) $$, '42501', NULL, 'or finish one');
select throws_ok($$ select ai_spent('11111111-1111-1111-1111-111111111111') $$, '42501', NULL, 'or work out what a household spends');
select lives_ok($$ update plants set about = 'A climber.', safety = 'Harmful if eaten.', soil = 'Airy mix.', pruning = 'In spring.' $$, 'a plant has a description, its safety, soil and pruning');
select throws_ok($$ update plants set about = repeat('x', 1001) $$, '23514', NULL, 'of a limited length');
select set_config('request.jwt.claims', '{"sub":"userB"}', true);
select is((select count(*)::int from ai_drafts), 0, 'household B sees none of them');

select * from finish();
rollback;
