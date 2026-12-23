-- Sabza schema. The tenant is the starter's generic "org": one org = one household.
-- Every org-owned table carries org_id and the shared sync columns, and has RLS.
-- Due dates are never stored: packages/core works them out from care_events.

create extension if not exists "pgcrypto";

-- Helper: the current user's id as text (works for Supabase Auth; Clerk sets the same claim).
create or replace function app_uid() returns text language sql stable as $$
  select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')
$$;

create or replace function is_time_zone(tz text) returns boolean language sql stable as $$
  select exists (select 1 from pg_timezone_names where name = tz)
$$;

create table orgs (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 120),
  time_zone   text not null default 'Asia/Dubai' check (is_time_zone(time_zone)),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz,
  created_by  text not null default app_uid()
);

-- Membership: user ids are text so the app can move between Supabase Auth and Clerk.
create table memberships (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references orgs(id) on delete cascade,
  user_id     text not null,
  role        text not null default 'member' check (role in ('owner','member')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz,
  created_by  text not null default app_uid(),
  unique (org_id, user_id)
);

create table plants (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references orgs(id) on delete cascade,
  name            text not null check (char_length(name) between 1 and 60),
  species         text not null default '' check (char_length(species) <= 60),
  pot             text not null default '' check (char_length(pot) <= 80),
  location        text not null default '' check (char_length(location) <= 60),
  notes           text not null default '' check (char_length(notes) <= 1000),
  condition       text check (condition in ('good','fair','poor')),
  condition_on    date,
  has_drainage    boolean,                          -- null = not checked yet
  dry_to          text not null default 'top' check (dry_to in ('top','half')),
  repotted_on     date,                             -- before the log began
  main_photo_path text,
  sort_order      integer not null default 0,
  archived_at     timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  deleted_at      timestamptz,
  created_by      text not null default app_uid(),
  unique (id, org_id)
);

create table care_plans (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references orgs(id) on delete cascade,
  plant_id      uuid not null,
  task_type     text not null check (task_type in ('water','fertilise','repot','clean','prune','pest_check','custom')),
  custom_label  text check (char_length(custom_label) between 1 and 60),
  summer_days   integer not null check (summer_days between 1 and 730),
  winter_days   integer not null check (winter_days between 1 and 730),
  start_on      date not null,
  active_months smallint[] not null default '{}' check (active_months <@ '{1,2,3,4,5,6,7,8,9,10,11,12}'::smallint[]),
  boost_days    integer check (boost_days between 1 and 730),
  boost_until   date,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz,
  created_by    text not null default app_uid(),
  check ((task_type = 'custom') = (custom_label is not null)),
  check ((boost_days is null) = (boost_until is null)),
  unique (id, plant_id, org_id),
  -- The pair keeps a plan in its plant's own household.
  foreign key (plant_id, org_id) references plants (id, org_id) on delete cascade
);
-- One live plan per standard task on each plant; custom tasks can repeat.
create unique index care_plans_one_per_task on care_plans (plant_id, task_type)
  where deleted_at is null and task_type <> 'custom';

-- One-off jobs, such as "Remove the yellow leaf". Done when a care_event points at it.
create table plant_jobs (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references orgs(id) on delete cascade,
  plant_id    uuid not null,
  label       text not null check (char_length(label) between 1 and 120),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz,
  created_by  text not null default app_uid(),
  unique (id, plant_id, org_id),
  foreign key (plant_id, org_id) references plants (id, org_id) on delete cascade
);

create table care_events (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references orgs(id) on delete cascade,
  plant_id      uuid not null,
  care_plan_id  uuid,
  plant_job_id  uuid,
  task_type     text not null check (task_type in ('water','fertilise','repot','clean','prune','pest_check','custom','job')),
  outcome       text not null default 'done' check (outcome in ('done','still_wet','skipped')),
  done_on       date not null,
  amount_ml     integer check (amount_ml between 1 and 20000),
  notes         text not null default '' check (char_length(notes) <= 500),
  photo_path    text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz,
  created_by    text not null default app_uid(),
  check (outcome <> 'still_wet' or task_type = 'water'),
  check ((task_type = 'job') = (plant_job_id is not null)),
  foreign key (plant_id, org_id) references plants (id, org_id) on delete cascade,
  foreign key (care_plan_id, plant_id, org_id) references care_plans (id, plant_id, org_id),
  foreign key (plant_job_id, plant_id, org_id) references plant_jobs (id, plant_id, org_id)
);

create index on memberships (user_id) where deleted_at is null;
create index on plants (org_id) where deleted_at is null;
create index on care_plans (org_id) where deleted_at is null;
create index on plant_jobs (org_id) where deleted_at is null;
create index on care_events (org_id, plant_id, done_on desc) where deleted_at is null;
