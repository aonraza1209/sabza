-- Signed-out users read nothing and create nothing.
begin;
select plan(5);
set local role postgres;
insert into orgs (id, name, created_by) values ('33333333-3333-3333-3333-333333333333','Home C','userC');
insert into plants (org_id, name, created_by) values ('33333333-3333-3333-3333-333333333333','Ivy C','userC');
set local role authenticated;
select set_config('request.jwt.claims', '{}', true);
select is((select count(*)::int from plants), 0, 'a session without a user sees no plants');
select throws_like($$ select create_org('x') $$, '%must be signed in%', 'and cannot create a household');
set local role anon;
select throws_ok($$ select count(*) from plants $$, '42501', NULL, 'the anon role cannot read plants');
select throws_ok($$ select count(*) from fertilisers $$, '42501', NULL, 'nor fertilisers');
select throws_ok($$ select create_org('x') $$, '42501', NULL, 'the anon role cannot create a household');
select * from finish();
rollback;
