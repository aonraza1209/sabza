-- Plant photos: only the household's members can see or add them.
begin;
select plan(9);

set local role postgres;
insert into orgs (id, name, created_by) values
  ('11111111-1111-1111-1111-111111111111','Home A','userA'),
  ('22222222-2222-2222-2222-222222222222','Home B','userB');
insert into memberships (org_id, user_id, role, created_by) values
  ('11111111-1111-1111-1111-111111111111','userA','owner','userA'),
  ('22222222-2222-2222-2222-222222222222','userB','owner','userB');

select is((select public from storage.buckets where id = 'plant-photos'), false, 'the photo bucket is private');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"userB"}', true);
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values
     ('plant-photos','22222222-2222-2222-2222-222222222222/bbbbbbbb-0000-0000-0000-000000000001/bbbbbbbb-0000-0000-0000-000000000002.jpg') $$,
  'userB can add a photo to their household');

select set_config('request.jwt.claims', '{"sub":"userA"}', true);
select is((select count(*)::int from storage.objects), 0, 'userA cannot see household B''s photos');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values
     ('plant-photos','22222222-2222-2222-2222-222222222222/bbbbbbbb-0000-0000-0000-000000000001/bbbbbbbb-0000-0000-0000-000000000003.jpg') $$,
  '42501', NULL, 'userA cannot add a photo to household B');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('plant-photos','11111111-1111-1111-1111-111111111111/page.html') $$,
  '42501', NULL, 'only names in our own form are accepted');
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values
     ('plant-photos','11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/aaaaaaaa-0000-0000-0000-000000000002.jpg') $$,
  'userA can add a photo to their own household');
select is((select count(*)::int from storage.objects), 1, 'and sees it');

set local role postgres;
update memberships set deleted_at = now() where user_id = 'userA';
set local role authenticated;
select is((select count(*)::int from storage.objects), 0, 'a removed member sees no photos');

set local role anon;
select set_config('request.jwt.claims', '{}', true);
select is((select count(*)::int from storage.objects), 0, 'signed-out visitors see no photos');

select * from finish();
rollback;
