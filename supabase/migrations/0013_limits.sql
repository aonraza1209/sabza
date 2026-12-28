-- Invitations end with the owner who made them, and a household has a size.

-- As in 0011. A former owner's open invitations are cancelled in the same step.
create or replace function cancel_invitations_of(p_org uuid, p_user text) returns void
language sql security definer set search_path = public as $$
  update invitations set deleted_at = now()
  where org_id = p_org and created_by = p_user and deleted_at is null and accepted_at is null
$$;

create or replace function set_member_role(p_member uuid, p_role text) returns void
language plpgsql security definer set search_path = public as $$
declare who memberships;
begin
  select * into who from memberships m where m.id = p_member and m.deleted_at is null;
  if who.id is null or not is_owner(who.org_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_role <> 'owner' then perform keep_an_owner(p_member); end if;
  -- Asked again, because the caller may have lost the right while waiting.
  if not is_owner(who.org_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  update memberships set role = p_role where id = p_member and deleted_at is null;
  if p_role <> 'owner' then perform cancel_invitations_of(who.org_id, who.user_id); end if;
end $$;

create or replace function remove_member(p_member uuid) returns void
language plpgsql security definer set search_path = public as $$
declare gone memberships;
begin
  select * into gone from memberships m where m.id = p_member;
  if gone.id is null or not (gone.user_id = app_uid() or is_owner(gone.org_id)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  -- Trying again after a lost reply is fine.
  if gone.deleted_at is not null then return; end if;
  perform keep_an_owner(p_member);
  if not (gone.user_id = app_uid() or is_owner(gone.org_id)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update memberships set deleted_at = now() where id = p_member and deleted_at is null;
  perform cancel_invitations_of(gone.org_id, gone.user_id);
end $$;

-- As in 0012, but asks again after waiting, like the two above.
create or replace function create_invitation(p_org uuid, p_name text) returns text
language plpgsql security definer set search_path = public as $$
declare
  -- Two random uuids: 244 random bits, which nobody can guess.
  token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not is_owner(p_org) then raise exception 'not allowed' using errcode = '42501'; end if;
  perform 1 from orgs o where o.id = p_org for update;
  if not is_owner(p_org) then raise exception 'not allowed' using errcode = '42501'; end if;
  if (select count(*) from invitations i where i.org_id = p_org and i.deleted_at is null
      and i.accepted_at is null and i.expires_at > now()) >= 20 then
    raise exception 'too_many_invitations';
  end if;
  insert into invitations (org_id, name, token_hash) values (p_org, p_name, invitation_hash(token));
  return token;
end $$;

-- The same for invitations that are open now.
update invitations i set deleted_at = now()
where i.deleted_at is null and i.accepted_at is null and not exists (
  select 1 from memberships m
  where m.org_id = i.org_id and m.user_id = i.created_by and m.role = 'owner' and m.deleted_at is null);

-- Someone is in one household. Asking again gives the one they have, so trying again after a lost
-- reply is fine. The lock makes two requests at once wait for each other.
create or replace function create_org(p_name text, p_time_zone text default 'Asia/Dubai') returns uuid
language plpgsql security definer set search_path = public as $$
declare home uuid;
begin
  if app_uid() is null then raise exception 'must be signed in'; end if;
  perform pg_advisory_xact_lock(hashtextextended('create_org ' || app_uid(), 0));
  select m.org_id into home from memberships m
  where m.user_id = app_uid() and m.deleted_at is null order by m.created_at limit 1;
  if home is not null then return home; end if;
  insert into orgs (name, time_zone, created_by) values (p_name, p_time_zone, app_uid()) returning id into home;
  insert into memberships (org_id, user_id, role, created_by) values (home, app_uid(), 'owner', app_uid());
  return home;
end $$;

-- The most rows a household can have in a table, far above what one needs. Deleted rows count,
-- because they are kept. The number is the trigger's argument.
create or replace function limit_rows() returns trigger
language plpgsql security definer set search_path = public as $$
declare over boolean;
begin
  execute format(
    'select exists (select 1 from (select distinct org_id from added) a
       where (select count(*) from %I.%I t where t.org_id = a.org_id) > $1)', tg_table_schema, tg_table_name)
  into over using tg_argv[0]::int;
  if over then raise exception 'too_many_rows'; end if;
  return null;
end $$;

create trigger plants_limit after insert on plants
  referencing new table as added for each statement execute function limit_rows('1000');
create trigger fertilisers_limit after insert on fertilisers
  referencing new table as added for each statement execute function limit_rows('500');
create trigger care_plans_limit after insert on care_plans
  referencing new table as added for each statement execute function limit_rows('10000');
create trigger plant_jobs_limit after insert on plant_jobs
  referencing new table as added for each statement execute function limit_rows('10000');
create trigger care_events_limit after insert on care_events
  referencing new table as added for each statement execute function limit_rows('100000');

-- The columns that had no length yet.
alter table plants add constraint plants_photo_path_length check (char_length(main_photo_path) <= 200);
alter table care_events add constraint care_events_photo_path_length check (char_length(photo_path) <= 200);
alter table care_plans add constraint care_plans_months_length check (cardinality(active_months) <= 12);

-- Whether this person may add this photo: 200 MB for each household, which is hundreds of photos.
create or replace function may_add_photo(path text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(is_member(photo_org(path)), false) and (
    select count(*) < 2000 and coalesce(sum((o.metadata ->> 'size')::bigint), 0) < 200 * 1024 * 1024
    from storage.objects o
    where o.bucket_id = 'plant-photos' and starts_with(o.name, split_part(path, '/', 1) || '/'))
$$;
drop policy plant_photos_insert on storage.objects;
create policy plant_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'plant-photos' and public.may_add_photo(name));

revoke execute on function cancel_invitations_of(uuid, text), limit_rows(), may_add_photo(text) from public, anon, authenticated;
grant execute on function may_add_photo(text) to authenticated;
