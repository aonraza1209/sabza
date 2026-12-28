-- How much one person and one household can store.
begin;
select plan(13);

create function pg_temp.act_as(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', who)::text, true)
$$;
set local role authenticated;

-- One household for each person
select pg_temp.act_as('one');
create temp table made as select create_org('First') as id;
select is((select create_org('Second')), (select id from made), 'asking again gives the household they have');
select is((select count(*)::int from orgs), 1, 'and makes no other');

-- Rows
select lives_ok($$ insert into plants (org_id, name) select id, 'Ivy' from made, generate_series(1, 1000) $$, 'a household can have 1000 plants');
select throws_ok($$ insert into plants (org_id, name) select id, 'Ivy' from made $$, 'P0001', 'too_many_rows', 'but no more');
select throws_ok($$ insert into fertilisers (org_id, name) select id, 'Feed' from made, generate_series(1, 501) $$, 'P0001', 'too_many_rows', 'fertilisers have a limit too');
select is((select count(*)::int from information_schema.triggers where trigger_name like '%\_limit' and event_object_schema = 'public'), 5, 'and so does each table that members add to');
select lives_ok($$ update plants set name = 'Fern' where org_id = (select id from made) $$, 'a full household can still be changed');
select throws_ok($$ update plants set main_photo_path = repeat('x', 201) $$, '23514', NULL, 'a photo''s name has a limit');
select pg_temp.act_as('two');
select create_org('Other');
select lives_ok($$ insert into plants (org_id, name) select id, 'Ivy' from orgs $$, 'another household is not affected');

-- Photos
select throws_ok($$ select limit_rows() $$, NULL, NULL, 'the helper cannot be called');
select ok(may_add_photo((select id from orgs) || '/aaaaaaaa-0000-0000-0000-000000000001/aaaaaaaa-0000-0000-0000-000000000002.jpg'), 'there is room for photos');
set local role postgres;
insert into storage.objects (bucket_id, name, metadata)
select 'plant-photos', o.id || '/aaaaaaaa-0000-0000-0000-000000000001/' || gen_random_uuid() || '.jpg', '{"size": 2097152}'
from orgs o, generate_series(1, 100) where o.name = 'Other';
set local role authenticated;
select ok(not may_add_photo((select id from orgs) || '/aaaaaaaa-0000-0000-0000-000000000001/aaaaaaaa-0000-0000-0000-000000000002.jpg'), 'until 200 MB is used');
select throws_ok($$ insert into storage.objects (bucket_id, name) select 'plant-photos', id || '/aaaaaaaa-0000-0000-0000-000000000001/aaaaaaaa-0000-0000-0000-000000000002.jpg' from orgs $$, '42501', NULL, 'and then a photo is refused');

select * from finish();
rollback;
