-- Questions about a plant, answered by an AI service, and which households may ask.
-- Members read them. Only the ask-plant Edge Function writes them, through the two functions
-- below, so nobody can get around the monthly limit.
create table ai_access (
  id                uuid primary key default gen_random_uuid(),
  org_id            uuid not null unique references orgs(id) on delete cascade,
  monthly_limit_usd numeric(6,2) not null default 5 check (monthly_limit_usd >= 0),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  deleted_at        timestamptz,
  created_by        text not null default coalesce(app_uid(), 'system')
);

create table plant_questions (
  id          uuid primary key,          -- made on the device, so trying again never asks twice
  org_id      uuid not null references orgs(id) on delete cascade,
  plant_id    uuid not null,
  question    text not null check (char_length(question) between 1 and 500),
  photo_path  text,
  status      text not null default 'asking' check (status in ('asking','answered','failed')),
  answer      jsonb,
  -- While asking: the most it is likely to cost. Afterwards: what it cost.
  cost_usd    numeric(8,5) not null check (cost_usd >= 0),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz,
  created_by  text not null,
  check ((status = 'answered') = (answer is not null)),
  foreign key (plant_id, org_id) references plants (id, org_id) on delete cascade
);
-- Deleted questions count towards the limit too, so this covers every row.
create index on plant_questions (org_id, created_at);

do $$
declare t text;
begin
  foreach t in array array['ai_access','plant_questions'] loop
    execute format('create trigger %I before update on %I for each row execute function set_updated_at()', t||'_set_updated', t);
    execute format('create trigger %I before update on %I for each row execute function lock_org_id()', t||'_lock_org', t);
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
    execute format('create policy %I on %I for select using (is_member(org_id))', t||'_select', t);
    execute format('revoke all on %I from anon, authenticated', t);
    execute format('grant select on %I to authenticated', t);
  end loop;
end $$;
-- Members may take a question away, and nothing else.
create policy plant_questions_update on plant_questions for update
  using (is_member(org_id)) with check (is_member(org_id));
grant update (deleted_at) on plant_questions to authenticated;

-- Checks that this person may ask, and sets money aside. 'ok' means: go and ask.
create or replace function start_question(
  p_id uuid, p_plant uuid, p_user text, p_question text, p_photo text, p_reserve numeric
) returns text language plpgsql security definer set search_path = public as $$
declare
  home uuid;
  before plant_questions;
  most numeric;
  spent numeric;
begin
  select p.org_id into home from plants p
  where p.id = p_plant and p.deleted_at is null and exists (
    select 1 from memberships m
    where m.org_id = p.org_id and m.user_id = p_user and m.deleted_at is null);
  if home is null then return 'not_found'; end if;
  if p_photo is not null
    and (photo_org(p_photo) is distinct from home or split_part(p_photo, '/', 2) <> p_plant::text)
  then return 'not_found'; end if;

  -- The lock makes two questions at once wait for each other, so both can't take the last money.
  select a.monthly_limit_usd into most from ai_access a
  where a.org_id = home and a.deleted_at is null for update;
  if most is null then return 'not_open'; end if;

  select * into before from plant_questions q where q.id = p_id;
  if found then
    return case when before.org_id = home and before.plant_id = p_plant then before.status else 'not_found' end;
  end if;

  select coalesce(sum(q.cost_usd), 0) into spent from plant_questions q
  where q.org_id = home and q.created_at >= date_trunc('month', now(), 'UTC');
  if spent + p_reserve > most then return 'limit'; end if;

  insert into plant_questions (id, org_id, plant_id, question, photo_path, cost_usd, created_by)
  values (p_id, home, p_plant, p_question, p_photo, p_reserve, p_user);
  return 'ok';
end $$;

-- Without an answer the question is marked as failed. Without a cost the money stays set aside,
-- for when it isn't known whether the AI service charged for it.
create or replace function finish_question(p_id uuid, p_answer jsonb, p_cost numeric) returns void
language sql security definer set search_path = public as $$
  update plant_questions set
    status = case when p_answer is null then 'failed' else 'answered' end,
    answer = p_answer,
    cost_usd = coalesce(p_cost, cost_usd)
  where id = p_id and status = 'asking'
$$;

revoke execute on function start_question(uuid, uuid, text, text, text, numeric) from public, anon, authenticated;
revoke execute on function finish_question(uuid, jsonb, numeric) from public, anon, authenticated;
grant execute on function start_question(uuid, uuid, text, text, text, numeric) to service_role;
grant execute on function finish_question(uuid, jsonb, numeric) to service_role;

-- Until sign-up is protected (step 6b) only one household may ask: the one with the most plants
-- when this runs. To let another in: insert into ai_access (org_id) values ('<household id>');
insert into ai_access (org_id)
select o.id from orgs o join plants p on p.org_id = o.id and p.deleted_at is null
where o.deleted_at is null
group by o.id order by count(*) desc, o.id limit 1;
