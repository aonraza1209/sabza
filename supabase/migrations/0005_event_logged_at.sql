-- When the person logged the care, set by their device. An entry made offline can reach the server
-- hours later, so created_at can't tell which of two entries on the same day came last.
alter table care_events add column logged_at timestamptz not null default now();
