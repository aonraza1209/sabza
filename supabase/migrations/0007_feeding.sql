-- The fertiliser plan. A fertiliser holds the dose on its label once; each plant's feeding plan
-- says how strong to mix it. The amounts to mix and to give are worked out in packages/core.
create table fertilisers (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references orgs(id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 60),
  label_dose   numeric(5,2) check (label_dose > 0 and label_dose <= 100), -- per litre; null = not known yet
  dose_unit    text not null default 'ml' check (dose_unit in ('ml','g')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz,
  created_by   text not null default app_uid(),
  unique (id, org_id)
);
create index on fertilisers (org_id) where deleted_at is null;

create trigger fertilisers_set_updated before update on fertilisers for each row execute function set_updated_at();
create trigger fertilisers_lock_org before update on fertilisers for each row execute function lock_org_id();

alter table fertilisers enable row level security;
alter table fertilisers force row level security;
create policy fertilisers_select on fertilisers for select using (is_member(org_id));
create policy fertilisers_insert on fertilisers for insert with check (is_member(org_id) and created_by = app_uid());
create policy fertilisers_update on fertilisers for update using (is_member(org_id)) with check (is_member(org_id));
revoke all on fertilisers from anon, authenticated;
grant select, insert, update on fertilisers to authenticated;

-- All optional, so plans and plants already in use stay as they are.
alter table plants add column pot_width_cm smallint check (pot_width_cm between 5 and 100);
alter table care_plans
  add column fertiliser_id uuid,
  add column feed_strength smallint check (feed_strength between 1 and 100), -- percent of the label's dose
  add column feed_ml integer check (feed_ml between 1 and 20000),            -- null = from the pot's width
  add column feed_tip text not null default '' check (char_length(feed_tip) <= 200),
  add constraint care_plans_feeding_only check (
    task_type = 'fertilise'
    or (fertiliser_id is null and feed_strength is null and feed_ml is null and feed_tip = '')
  ),
  -- The pair keeps a plan on its own household's fertiliser.
  add constraint care_plans_fertiliser foreign key (fertiliser_id, org_id) references fertilisers (id, org_id);
