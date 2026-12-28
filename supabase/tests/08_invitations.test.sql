-- Invitations: only owners make them, they work once, and joining never costs anyone their plants.
begin;
select plan(46);

set local role postgres;
insert into orgs (id, name, created_by) values
  ('11111111-1111-1111-1111-111111111111','Home A','a'),
  ('22222222-2222-2222-2222-222222222222','Home B','b'),
  ('33333333-3333-3333-3333-333333333333','Empty','c'),
  ('44444444-4444-4444-4444-444444444444','Shared','d');
insert into memberships (org_id, user_id, role, created_by) values
  ('11111111-1111-1111-1111-111111111111','owner','owner','a'),
  ('11111111-1111-1111-1111-111111111111','member','member','a'),
  ('22222222-2222-2222-2222-222222222222','grower','owner','b'),
  ('33333333-3333-3333-3333-333333333333','newcomer','owner','c'),
  ('44444444-4444-4444-4444-444444444444','sharer','owner','d'),
  ('44444444-4444-4444-4444-444444444444','sharer2','owner','d');
insert into plants (org_id, name, created_by) values
  ('11111111-1111-1111-1111-111111111111','Ivy A','a'),
  ('22222222-2222-2222-2222-222222222222','Ivy B','b');
create temp table link (name text primary key, token text);
grant all on link to authenticated, anon;

create function pg_temp.act_as(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', who)::text, true)
$$;
create function pg_temp.link(who text) returns text language sql as $$ select token from link where name = who $$;
set local role authenticated;

-- Making and seeing them
select pg_temp.act_as('member');
select throws_ok($$ select create_invitation('11111111-1111-1111-1111-111111111111','Sam') $$, '42501', NULL, 'a member cannot invite');
select pg_temp.act_as('grower');
select throws_ok($$ select create_invitation('11111111-1111-1111-1111-111111111111','Sam') $$, '42501', NULL, 'nor can another household''s owner');
select pg_temp.act_as('owner');
select lives_ok($$ insert into link select w, create_invitation('11111111-1111-1111-1111-111111111111', w) from unnest('{sam,kim,late,gone}'::text[]) w $$, 'an owner can');
select ok((select bool_and(char_length(token) = 64) from link), 'the token is long');
select is((select count(*)::int from invitations), 4, 'the owner sees them');
select throws_ok($$ select token_hash from invitations $$, '42501', NULL, 'but not the hash');
select throws_ok($$ select create_invitation('11111111-1111-1111-1111-111111111111',' '::text || repeat('x',60)) $$, '23514', NULL, 'the name has a limit');
select throws_ok($$ insert into invitations (org_id, name, token_hash) values ('11111111-1111-1111-1111-111111111111','x','y') $$, '42501', NULL, 'nobody writes the table directly');
select throws_ok($$ update invitations set expires_at = now() + interval '1 year' $$, '42501', NULL, 'nor extends one');
select throws_ok($$ select invitation_hash('x') $$, '42501', NULL, 'the helper cannot be called');
select pg_temp.act_as('member');
select is((select count(*)::int from invitations), 0, 'a member does not see them');
select throws_ok($$ select cancel_invitation(gen_random_uuid()) $$, '42501', NULL, 'nor cancels them');
select pg_temp.act_as('grower');
select is((select count(*)::int from invitations), 0, 'another household does not see them');

set local role postgres;
create temp table ids as select id, name from invitations;
grant select on ids to authenticated;
update invitations set expires_at = now() where name = 'late';
set local role authenticated;
select throws_ok($$ select cancel_invitation((select id from ids where name = 'gone')) $$, '42501', NULL, 'nor cancels them, even with the id');
select pg_temp.act_as('owner');
select lives_ok($$ select cancel_invitation((select id from ids where name = 'gone')) $$, 'an owner cancels one');

-- Before signing in
set local role anon;
select set_config('request.jwt.claims', '{}', true);
select is(invitation_household(pg_temp.link('sam')), 'Home A', 'a signed-out person with the link sees the household''s name');
select is(invitation_household(pg_temp.link('late')), NULL, 'not once it has expired');
select is(invitation_household(pg_temp.link('gone')), NULL, 'nor once it is cancelled');
select is(invitation_household('guess'), NULL, 'nor with a guess');
select throws_ok($$ select accept_invitation('guess') $$, '42501', NULL, 'and cannot join');
select throws_ok($$ select count(*) from invitations $$, '42501', NULL, 'or read the table');
set local role authenticated;
select throws_ok(format('select accept_invitation(%L)', pg_temp.link('sam')), '42501', NULL, 'nor can a session without a user');

-- Joining
select pg_temp.act_as('newcomer');
select throws_ok(format('select accept_invitation(%L)', pg_temp.link('late')), 'P0001', 'invitation_over', 'an expired link does not work');
select throws_ok(format('select accept_invitation(%L)', pg_temp.link('gone')), 'P0001', 'invitation_over', 'nor a cancelled one');
select throws_ok($$ select accept_invitation('guess') $$, 'P0001', 'invitation_over', 'nor a guess');
select is(accept_invitation(pg_temp.link('sam')), '11111111-1111-1111-1111-111111111111'::uuid, 'the link lets them in');
select is(accept_invitation(pg_temp.link('sam')), '11111111-1111-1111-1111-111111111111'::uuid, 'trying again after a lost reply is fine');
select results_eq($$ select org_id, role from memberships where user_id = 'newcomer' and deleted_at is null $$,
  $$ values ('11111111-1111-1111-1111-111111111111'::uuid, 'member') $$, 'as a member, and their empty household is gone');
select is((select count(*)::int from plants), 1, 'they see the plants');

select pg_temp.act_as('grower');
select is(invitation_household(pg_temp.link('sam')), NULL, 'a used link shows nothing to anyone else');
select throws_ok(format('select accept_invitation(%L)', pg_temp.link('sam')), 'P0001', 'invitation_over', 'and does not work twice');
select throws_ok(format('select accept_invitation(%L)', pg_temp.link('kim')), 'P0001', 'other_household', 'someone with plants of their own keeps them');
select is((select count(*)::int from plants), 1, 'and nothing changed');
select pg_temp.act_as('sharer');
select throws_ok(format('select accept_invitation(%L)', pg_temp.link('kim')), 'P0001', 'other_household', 'so does someone who shares a household');

-- Coming back
select pg_temp.act_as('owner');
select is(accept_invitation(pg_temp.link('kim')), '11111111-1111-1111-1111-111111111111'::uuid, 'an owner opening their own link stays an owner');
select lives_ok($$ select remove_member((select id from memberships where user_id = 'newcomer' and org_id = '11111111-1111-1111-1111-111111111111')) $$, 'the owner removes the newcomer');
select pg_temp.act_as('newcomer');
select throws_ok(format('select accept_invitation(%L)', pg_temp.link('sam')), 'P0001', 'invitation_over', 'who cannot come back with the old link');
select is(accept_invitation(pg_temp.link('kim')), '11111111-1111-1111-1111-111111111111'::uuid, 'but can with a new one, which the owner did not use up');

-- An owner's open invitations end when they stop being one
set local role postgres;
insert into memberships (id, org_id, user_id, role, created_by) values
  ('a0000000-0000-0000-0000-0000000000a1','11111111-1111-1111-1111-111111111111','second','owner','a'),
  ('a0000000-0000-0000-0000-0000000000a2','11111111-1111-1111-1111-111111111111','third','owner','a');
set local role authenticated;
select pg_temp.act_as('second');
select lives_ok($$ insert into link select 'second', create_invitation('11111111-1111-1111-1111-111111111111', 'x') $$, 'a second owner invites someone');
select pg_temp.act_as('third');
select lives_ok($$ insert into link select 'third', create_invitation('11111111-1111-1111-1111-111111111111', 'x') $$, 'and a third');
select throws_ok($$ select cancel_invitations_of('11111111-1111-1111-1111-111111111111', 'owner') $$, '42501', NULL, 'the helper cannot be called');
select pg_temp.act_as('owner');
select lives_ok($$ insert into link select 'first', create_invitation('11111111-1111-1111-1111-111111111111', 'x') $$, 'so does the first');
select remove_member('a0000000-0000-0000-0000-0000000000a1');
select set_member_role('a0000000-0000-0000-0000-0000000000a2', 'member');
select is(invitation_household(pg_temp.link('third')), NULL, 'an owner who becomes a member has no open invitations');
select is(invitation_household(pg_temp.link('first')), 'Home A', 'other owners keep theirs');
select pg_temp.act_as('second');
select throws_ok(format('select accept_invitation(%L)', pg_temp.link('second')), 'P0001', 'invitation_over', 'a removed owner''s link has ended');
select is((select count(*)::int from plants), 0, 'and they see nothing');

select * from finish();
rollback;
