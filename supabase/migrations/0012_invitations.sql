-- Invitations: a link an owner hands to one person. It works once, for 7 days, and makes a member.
-- Only a hash of the link's token is kept, so nobody can read a working link from the database.
create table invitations (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references orgs(id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 60),  -- who it is for
  token_hash   text not null unique,
  expires_at   timestamptz not null default now() + interval '7 days',
  accepted_at  timestamptz,
  accepted_by  text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz,                                               -- cancelled
  created_by   text not null default app_uid(),
  check ((accepted_at is null) = (accepted_by is null))
);
create index on invitations (org_id) where deleted_at is null and accepted_at is null;

create trigger invitations_set_updated before update on invitations for each row execute function set_updated_at();
create trigger invitations_lock_org before update on invitations for each row execute function lock_org_id();
alter table invitations enable row level security;
alter table invitations force row level security;
create policy invitations_select on invitations for select using (is_owner(org_id));
revoke all on invitations from anon, authenticated;
-- Not token_hash. Every change goes through the functions below.
grant select (id, org_id, name, expires_at, accepted_at, accepted_by, created_at, updated_at, deleted_at, created_by)
  on invitations to authenticated;

create or replace function invitation_hash(p_token text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
$$;

-- Gives back the token, which is never shown again.
create or replace function create_invitation(p_org uuid, p_name text) returns text
language plpgsql security definer set search_path = public as $$
declare
  -- Two random uuids: 244 random bits, which nobody can guess.
  token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not is_owner(p_org) then raise exception 'not allowed' using errcode = '42501'; end if;
  perform 1 from orgs o where o.id = p_org for update;
  if (select count(*) from invitations i where i.org_id = p_org and i.deleted_at is null
      and i.accepted_at is null and i.expires_at > now()) >= 20 then
    raise exception 'too_many_invitations';
  end if;
  insert into invitations (org_id, name, token_hash) values (p_org, p_name, invitation_hash(token));
  return token;
end $$;

create or replace function cancel_invitation(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare home uuid;
begin
  select i.org_id into home from invitations i where i.id = p_id;
  if home is null or not is_owner(home) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update invitations set deleted_at = now() where id = p_id and deleted_at is null and accepted_at is null;
end $$;

-- The household's name, for whoever holds a link that still works. Also before they have an account,
-- so that nobody signs up for an invitation that has ended.
create or replace function invitation_household(p_token text) returns text
language sql stable security definer set search_path = public as $$
  select o.name from invitations i join orgs o on o.id = i.org_id and o.deleted_at is null
  where i.token_hash = invitation_hash(p_token) and i.deleted_at is null and i.expires_at > now()
    and (i.accepted_at is null or is_member(i.org_id))
$$;

-- Makes the caller a member. Someone can be in one household, so an empty one they made on the way
-- in is given up. One with plants or other people in it is never touched: 'other_household'.
create or replace function accept_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  invited invitations;
  own uuid;
begin
  if app_uid() is null then raise exception 'must be signed in' using errcode = '42501'; end if;
  -- The lock makes two people with the same link wait for each other.
  select i.* into invited from invitations i where i.token_hash = invitation_hash(p_token) for update;
  -- Already in: they opened their own household's link, or are trying again after a lost reply.
  if invited.id is not null and is_member(invited.org_id) then return invited.org_id; end if;
  if invited.id is null or invited.deleted_at is not null or invited.accepted_at is not null
    or invited.expires_at <= now()
  then raise exception 'invitation_over'; end if;
  perform 1 from orgs o where o.id = invited.org_id and o.deleted_at is null for update;
  if not found then raise exception 'invitation_over'; end if;

  for own in
    select m.org_id from memberships m where m.user_id = app_uid() and m.deleted_at is null
  loop
    perform 1 from orgs o where o.id = own for update;
    if exists (select 1 from plants p where p.org_id = own and p.deleted_at is null)
      or exists (select 1 from memberships m
                 where m.org_id = own and m.user_id <> app_uid() and m.deleted_at is null)
    then raise exception 'other_household'; end if;
    update memberships set deleted_at = now() where org_id = own and user_id = app_uid();
    update orgs set deleted_at = now() where id = own;
  end loop;

  insert into memberships (org_id, user_id, role, created_by)
  values (invited.org_id, app_uid(), 'member', app_uid())
  -- Someone who was in this household before comes back as a member.
  on conflict (org_id, user_id) do update set deleted_at = null, role = 'member', created_at = now();
  update invitations set accepted_at = now(), accepted_by = app_uid() where id = invited.id;
  return invited.org_id;
end $$;

revoke execute on function invitation_hash(text), create_invitation(uuid, text), cancel_invitation(uuid),
  invitation_household(text), accept_invitation(text) from public, anon, authenticated;
grant execute on function create_invitation(uuid, text), cancel_invitation(uuid), accept_invitation(text) to authenticated;
grant execute on function invitation_household(text) to anon, authenticated;
