-- Create a household and make the caller its owner, in one transaction.
create or replace function create_org(p_name text, p_time_zone text default 'Asia/Dubai') returns uuid
language plpgsql security definer set search_path = public as $$
declare new_id uuid;
begin
  if app_uid() is null then raise exception 'must be signed in'; end if;
  insert into orgs (name, time_zone, created_by) values (p_name, p_time_zone, app_uid()) returning id into new_id;
  insert into memberships (org_id, user_id, role, created_by) values (new_id, app_uid(), 'owner', app_uid());
  return new_id;
end $$;

revoke execute on function create_org(text, text) from public, anon;
grant execute on function create_org(text, text) to authenticated;
