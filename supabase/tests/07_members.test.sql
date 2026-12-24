-- Household members: who sees them, who changes them, and never a household without an owner.
begin;
select plan(27);

set local role postgres;
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-00000000000a','owner@example.com'),
  ('aaaaaaaa-0000-0000-0000-00000000000b','member@example.com'),
  ('bbbbbbbb-0000-0000-0000-00000000000a','stranger@example.com');
insert into orgs (id, name, created_by) values
  ('11111111-1111-1111-1111-111111111111','Home A','a'),
  ('22222222-2222-2222-2222-222222222222','Home B','b');
insert into memberships (id, org_id, user_id, role, created_by, created_at) values
  ('a0000000-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','aaaaaaaa-0000-0000-0000-00000000000a','owner','a','2026-12-01'),
  ('a0000000-0000-0000-0000-000000000002','11111111-1111-1111-1111-111111111111','aaaaaaaa-0000-0000-0000-00000000000b','member','a','2026-12-02'),
  ('b0000000-0000-0000-0000-000000000001','22222222-2222-2222-2222-222222222222','bbbbbbbb-0000-0000-0000-00000000000a','owner','b','2026-12-01');

create function pg_temp.act_as(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', who)::text, true)
$$;
set local role authenticated;

-- A member
select pg_temp.act_as('aaaaaaaa-0000-0000-0000-00000000000b');
select results_eq(
  $$ select email, role from household_members('11111111-1111-1111-1111-111111111111') $$,
  $$ values ('owner@example.com','owner'), ('member@example.com','member') $$,
  'a member sees who is in the household');
select is((select count(*)::int from household_members('22222222-2222-2222-2222-222222222222')), 0, 'but nobody in another household');
select throws_ok($$ select email from auth.users $$, '42501', NULL, 'and no other accounts');
select throws_ok($$ select set_member_role('a0000000-0000-0000-0000-000000000002','owner') $$, '42501', NULL, 'a member cannot promote themselves');
select throws_ok($$ select remove_member('a0000000-0000-0000-0000-000000000001') $$, '42501', NULL, 'a member cannot remove the owner');
select throws_ok($$ select keep_an_owner('a0000000-0000-0000-0000-000000000001') $$, '42501', NULL, 'the helper cannot be called');

-- Another household's owner
select pg_temp.act_as('bbbbbbbb-0000-0000-0000-00000000000a');
select is((select count(*)::int from household_members('11111111-1111-1111-1111-111111111111')), 0, 'a stranger sees no members');
select throws_ok($$ select set_member_role('a0000000-0000-0000-0000-000000000002','owner') $$, '42501', NULL, 'nor changes them');
select throws_ok($$ select remove_member('a0000000-0000-0000-0000-000000000002') $$, '42501', NULL, 'nor removes them');
select throws_ok($$ select remove_member('a0000000-0000-0000-0000-0000000000ff') $$, '42501', NULL, 'an id that does not exist gets the same answer');

-- The owner
select pg_temp.act_as('aaaaaaaa-0000-0000-0000-00000000000a');
select throws_ok(
  $$ insert into memberships (org_id, user_id) values ('11111111-1111-1111-1111-111111111111','bbbbbbbb-0000-0000-0000-00000000000a') $$,
  '42501', NULL, 'an owner cannot add someone without their consent');
select throws_ok($$ select remove_member('a0000000-0000-0000-0000-000000000001') $$, 'P0001', 'last_owner', 'the only owner cannot leave');
select throws_ok($$ select set_member_role('a0000000-0000-0000-0000-000000000001','member') $$, 'P0001', 'last_owner', 'nor stop being an owner');
select throws_ok($$ select set_member_role('a0000000-0000-0000-0000-000000000002','admin') $$, '23514', NULL, 'there are only two roles');
select lives_ok($$ update orgs set name = 'New name', time_zone = 'Europe/London' where id = '11111111-1111-1111-1111-111111111111' $$, 'an owner changes the name and time zone');
select throws_ok($$ update orgs set time_zone = 'Mars/Base' $$, '23514', NULL, 'to a real one');
select throws_ok($$ update orgs set deleted_at = now() $$, '42501', NULL, 'and nothing else');
select lives_ok($$ select set_member_role('a0000000-0000-0000-0000-000000000002','owner') $$, 'an owner makes someone else an owner');
select lives_ok($$ select set_member_role('a0000000-0000-0000-0000-000000000001','member') $$, 'and can then step down');
select throws_ok($$ select set_member_role('a0000000-0000-0000-0000-000000000002','member') $$, '42501', NULL, 'losing the right at once');
select lives_ok($$ select remove_member('a0000000-0000-0000-0000-000000000001') $$, 'a member can leave');
select lives_ok($$ select remove_member('a0000000-0000-0000-0000-000000000001') $$, 'trying again after a lost reply is fine');
select is((select count(*)::int from household_members('11111111-1111-1111-1111-111111111111')), 0, 'and then sees nobody');
select is((select count(*)::int from orgs), 0, 'and no household');

select pg_temp.act_as('aaaaaaaa-0000-0000-0000-00000000000b');
select is((select count(*)::int from household_members('11111111-1111-1111-1111-111111111111')), 1, 'the other owner is still there');
select throws_ok($$ select remove_member('a0000000-0000-0000-0000-000000000002') $$, 'P0001', 'last_owner', 'and is now the last one');

set local role anon;
select throws_ok($$ select household_members('11111111-1111-1111-1111-111111111111') $$, '42501', NULL, 'signed-out people cannot ask');

select * from finish();
rollback;
