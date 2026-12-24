-- A new plant from a photo: what the drafted plan says about it, and the paid requests behind it.
-- All optional, so plants already here stay as they are.
alter table plants
  add column about   text not null default '' check (char_length(about) <= 1000),
  add column safety  text not null default '' check (char_length(safety) <= 400),  -- children and pets
  add column soil    text not null default '' check (char_length(soil) <= 600),    -- and when to repot
  add column pruning text not null default '' check (char_length(pruning) <= 600);

-- One row for each request, before there is a plant to tie it to. The photo isn't kept.
-- Only the new-plant Edge Function writes them, through the two functions below.
create table ai_drafts (
  id          uuid primary key,          -- made on the device, so trying again never costs twice
  org_id      uuid not null references orgs(id) on delete cascade,
  step        text not null check (step in ('identify','plan')),
  status      text not null default 'asking' check (status in ('asking','answered','failed')),
  result      jsonb,
  -- While asking: the most it is likely to cost. Afterwards: what it cost.
  cost_usd    numeric(8,5) not null check (cost_usd >= 0),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz,
  created_by  text not null,
  check ((status = 'answered') = (result is not null))
);
create index on ai_drafts (org_id, created_at);
create trigger ai_drafts_set_updated before update on ai_drafts for each row execute function set_updated_at();
create trigger ai_drafts_lock_org before update on ai_drafts for each row execute function lock_org_id();
alter table ai_drafts enable row level security;
alter table ai_drafts force row level security;
create policy ai_drafts_select on ai_drafts for select using (is_member(org_id));
revoke all on ai_drafts from anon, authenticated;
grant select on ai_drafts to authenticated;

-- What the household's AI requests cost this month, in UTC. Deleted rows count too.
create or replace function ai_spent(p_org uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select
    (select coalesce(sum(q.cost_usd), 0) from plant_questions q
     where q.org_id = p_org and q.created_at >= date_trunc('month', now(), 'UTC'))
    + (select coalesce(sum(d.cost_usd), 0) from ai_drafts d
       where d.org_id = p_org and d.created_at >= date_trunc('month', now(), 'UTC'))
$$;

-- As in 0009, but new plants and questions now share the monthly limit.
create or replace function start_question(
  p_id uuid, p_plant uuid, p_user text, p_question text, p_photo text, p_reserve numeric
) returns text language plpgsql security definer set search_path = public as $$
declare
  home uuid;
  before plant_questions;
  most numeric;
begin
  select p.org_id into home from plants p
  where p.id = p_plant and p.deleted_at is null and exists (
    select 1 from memberships m
    where m.org_id = p.org_id and m.user_id = p_user and m.deleted_at is null);
  if home is null then return 'not_found'; end if;
  if p_photo is not null
    and (photo_org(p_photo) is distinct from home or split_part(p_photo, '/', 2) <> p_plant::text)
  then return 'not_found'; end if;

  -- The lock makes two requests at once wait for each other, so both can't take the last money.
  select a.monthly_limit_usd into most from ai_access a
  where a.org_id = home and a.deleted_at is null for update;
  if most is null then return 'not_open'; end if;

  select * into before from plant_questions q where q.id = p_id;
  if found then
    return case when before.org_id = home and before.plant_id = p_plant then before.status else 'not_found' end;
  end if;

  if ai_spent(home) + p_reserve > most then return 'limit'; end if;

  insert into plant_questions (id, org_id, plant_id, question, photo_path, cost_usd, created_by)
  values (p_id, home, p_plant, p_question, p_photo, p_reserve, p_user);
  return 'ok';
end $$;

-- Checks that this person may ask, and sets money aside. A status of 'ok' means: go and ask.
-- 'answered' comes with the earlier result, for when the reply was lost on the way.
create or replace function start_draft(
  p_id uuid, p_org uuid, p_user text, p_step text, p_reserve numeric
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  before ai_drafts;
  most numeric;
begin
  if not exists (
    select 1 from memberships m join orgs o on o.id = m.org_id
    where m.org_id = p_org and m.user_id = p_user and m.deleted_at is null and o.deleted_at is null)
  then return jsonb_build_object('status', 'not_found'); end if;

  select a.monthly_limit_usd into most from ai_access a
  where a.org_id = p_org and a.deleted_at is null for update;
  if most is null then return jsonb_build_object('status', 'not_open'); end if;

  select * into before from ai_drafts d where d.id = p_id;
  if found then
    if before.org_id <> p_org or before.step <> p_step then return jsonb_build_object('status', 'not_found'); end if;
    return jsonb_build_object('status', before.status, 'result', before.result);
  end if;

  if ai_spent(p_org) + p_reserve > most then return jsonb_build_object('status', 'limit'); end if;

  insert into ai_drafts (id, org_id, step, cost_usd, created_by)
  values (p_id, p_org, p_step, p_reserve, p_user);
  return jsonb_build_object('status', 'ok');
end $$;

-- Works like finish_question: no result means it failed, and no cost keeps the money set aside.
create or replace function finish_draft(p_id uuid, p_result jsonb, p_cost numeric) returns void
language sql security definer set search_path = public as $$
  update ai_drafts set
    status = case when p_result is null then 'failed' else 'answered' end,
    result = p_result,
    cost_usd = coalesce(p_cost, cost_usd)
  where id = p_id and status = 'asking'
$$;

revoke execute on function ai_spent(uuid) from public, anon, authenticated;
revoke execute on function start_draft(uuid, uuid, text, text, numeric) from public, anon, authenticated;
revoke execute on function finish_draft(uuid, jsonb, numeric) from public, anon, authenticated;
grant execute on function start_draft(uuid, uuid, text, text, numeric) to service_role;
grant execute on function finish_draft(uuid, jsonb, numeric) to service_role;
