-- Light: what the spot gives, and what the plant needs. The usual needs of a type live in
-- packages/core; the light_best to light_tip columns are only filled in when someone changes them.
alter table plants
  add column light           text check (light in ('low','medium','bright','direct')),
  add column light_best      text check (light_best in ('low','medium','bright','direct')),
  add column light_lowest    text check (light_lowest in ('low','medium','bright','direct')),
  add column light_strongest text check (light_strongest in ('low','medium','bright','direct')),
  add column light_tip       text not null default '' check (char_length(light_tip) <= 200),
  -- All three or none, from darkest to strongest.
  add constraint plants_light_needs check (
    (light_best is null and light_lowest is null and light_strongest is null and light_tip = '')
    or (
      light_best is not null and light_lowest is not null and light_strongest is not null
      and array_position(array['low','medium','bright','direct'], light_lowest)
        <= array_position(array['low','medium','bright','direct'], light_best)
      and array_position(array['low','medium','bright','direct'], light_best)
        <= array_position(array['low','medium','bright','direct'], light_strongest)
    )
  );
