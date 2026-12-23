-- updated_at maintenance, and a lock so org_id and created_by can never change after insert.
create or replace function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

create or replace function lock_org_id() returns trigger language plpgsql as $$
begin
  if new.org_id is distinct from old.org_id then
    raise exception 'org_id is immutable';
  end if;
  if new.created_by is distinct from old.created_by then
    raise exception 'created_by is immutable';
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['orgs','memberships','plants','care_plans','plant_jobs','care_events'] loop
    execute format('create trigger %I before update on %I for each row execute function set_updated_at()', t||'_set_updated', t);
  end loop;
  foreach t in array array['memberships','plants','care_plans','plant_jobs','care_events'] loop
    execute format('create trigger %I before update on %I for each row execute function lock_org_id()', t||'_lock_org', t);
  end loop;
end $$;
