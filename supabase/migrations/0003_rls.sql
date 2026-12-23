-- Membership helpers, then RLS on every table. Policies are SECURITY-sensitive: change with a test.
create or replace function is_member(target uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from memberships m
    where m.org_id = target and m.user_id = app_uid() and m.deleted_at is null
  )
$$;

create or replace function is_owner(target uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from memberships m
    where m.org_id = target and m.user_id = app_uid() and m.role = 'owner' and m.deleted_at is null
  )
$$;

-- orgs: members read; owners update. Households are created only through create_org().
alter table orgs enable row level security;
alter table orgs force row level security;
create policy orgs_select on orgs for select using (is_member(id));
create policy orgs_update on orgs for update using (is_owner(id)) with check (is_owner(id));

-- memberships: a member sees their household's memberships; only an owner adds or changes them.
-- The first owner is added by create_org(). Never let users insert their own row here:
-- that would let anyone make themselves an owner of any household whose id they know.
alter table memberships enable row level security;
alter table memberships force row level security;
create policy memberships_select on memberships for select using (is_member(org_id));
create policy memberships_insert on memberships for insert with check (is_owner(org_id));
create policy memberships_update on memberships for update using (is_owner(org_id)) with check (is_owner(org_id));

-- Household content: full access within your own household, none outside it.
do $$
declare t text;
begin
  foreach t in array array['plants','care_plans','plant_jobs','care_events'] loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
    execute format('create policy %I on %I for select using (is_member(org_id))', t||'_select', t);
    execute format('create policy %I on %I for insert with check (is_member(org_id) and created_by = app_uid())', t||'_insert', t);
    execute format('create policy %I on %I for update using (is_member(org_id)) with check (is_member(org_id))', t||'_update', t);
  end loop;
end $$;

-- Signed-in users only, and no hard deletes: rows are soft-deleted with deleted_at.
revoke all on all tables in schema public from anon, authenticated;
grant select, update on orgs to authenticated;
grant select, insert, update on memberships, plants, care_plans, plant_jobs, care_events to authenticated;
