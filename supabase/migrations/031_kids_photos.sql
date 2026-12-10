-- Kids Hub → Photos: a family photo album the kids can flip through
-- (photos.html). One private Storage bucket, files at
-- {household_id}/{name}.jpg, walled off per household like family-docs.
-- Run in Supabase → SQL Editor. Safe to re-run.

insert into storage.buckets (id, name, public)
values ('photos', 'photos', false)
on conflict (id) do nothing;

drop policy if exists "hh read photos"   on storage.objects;
drop policy if exists "hh insert photos" on storage.objects;
drop policy if exists "hh delete photos" on storage.objects;

create policy "hh read photos" on storage.objects for select using (
  bucket_id = 'photos' and (storage.foldername(name))[1] in (select public.my_household_ids()::text));
create policy "hh insert photos" on storage.objects for insert with check (
  bucket_id = 'photos' and (storage.foldername(name))[1] in (select public.my_household_ids()::text));
create policy "hh delete photos" on storage.objects for delete using (
  bucket_id = 'photos' and (storage.foldername(name))[1] in (select public.my_household_ids()::text));
