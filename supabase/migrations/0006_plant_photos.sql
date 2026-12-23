-- Private storage for plant photos. A photo's name is household/plant/photo.jpg, and only
-- members of that household can see or add it. Photos are never replaced or deleted by the app:
-- a new photo gets a new name, so Undo works and copies on devices never go stale.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('plant-photos', 'plant-photos', false, 2097152, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- The household a photo belongs to, or null when the name isn't one of ours.
create or replace function photo_org(path text) returns uuid language sql immutable set search_path = '' as $$
  select case
    when path ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}){2}\.jpg$'
    then split_part(path, '/', 1)::uuid
  end
$$;

create policy plant_photos_select on storage.objects for select to authenticated
  using (bucket_id = 'plant-photos' and public.is_member(public.photo_org(name)));
create policy plant_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'plant-photos' and public.is_member(public.photo_org(name)));
