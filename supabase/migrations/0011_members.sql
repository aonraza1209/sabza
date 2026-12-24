-- Household members: who they are, and the only ways to change them.

-- The people in a household, with the email they log in with. Members only.
create or replace function household_members(p_org uuid)
returns table (id uuid, user_id text, email text, role text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.id, m.user_id, u.email::text, m.role, m.created_at
  from public.memberships m
  left join auth.users u on u.id::text = m.user_id
  where m.org_id = p_org and m.deleted_at is null and public.is_member(p_org)
  order by m.created_at, m.id
$$;

-- Waits for other changes to the same household's members, so two owners can't leave at once.
-- Then refuses when nobody else in it is an owner. Only the two functions below call this.
create or replace function keep_an_owner(p_member uuid) returns void
language plpgsql security definer set search_path = public as $$
declare home uuid;
begin
  select m.org_id into home from memberships m where m.id = p_member;
  perform 1 from orgs o where o.id = home for update;
  if not exists (
    select 1 from memberships m
    where m.org_id = home and m.id <> p_member and m.role = 'owner' and m.deleted_at is null
  ) then
    raise exception 'last_owner';
  end if;
end $$;

create or replace function set_member_role(p_member uuid, p_role text) returns void
language plpgsql security definer set search_path = public as $$
declare home uuid;
begin
  select m.org_id into home from memberships m where m.id = p_member and m.deleted_at is null;
  if home is null or not is_owner(home) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_role <> 'owner' then perform keep_an_owner(p_member); end if;
  -- Asked again, because the caller may have lost the right while waiting.
  if not is_owner(home) then raise exception 'not allowed' using errcode = '42501'; end if;
  update memberships set role = p_role where id = p_member and deleted_at is null;
end $$;

-- An owner removes someone, or a member leaves. What they logged stays.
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
end $$;

revoke execute on function household_members(uuid), keep_an_owner(uuid), set_member_role(uuid, text), remove_member(uuid) from public, anon, authenticated;
grant execute on function household_members(uuid), set_member_role(uuid, text), remove_member(uuid) to authenticated;

-- Nobody writes memberships directly any more. Before this, an owner could add anyone whose id
-- they knew without asking, and the last owner could leave a household that nobody could manage.
drop policy memberships_insert on memberships;
drop policy memberships_update on memberships;
revoke insert, update on memberships from authenticated;

-- An owner changes the name and the time zone, and nothing else about the household.
revoke update on orgs from authenticated;
grant update (name, time_zone) on orgs to authenticated;
