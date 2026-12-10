-- Games: a grown-up's own voice recordings (assets/voice.js). One private
-- Storage bucket, files at {household_id}/{game}/{name}.wav, walled off per
-- household the same way as family-docs.
-- Run in Supabase → SQL Editor. Safe to re-run.

insert into storage.buckets (id, name, public)
values ('voice', 'voice', false)
on conflict (id) do nothing;

drop policy if exists "hh read voice"   on storage.objects;
drop policy if exists "hh insert voice" on storage.objects;
drop policy if exists "hh update voice" on storage.objects;
drop policy if exists "hh delete voice" on storage.objects;

create policy "hh read voice" on storage.objects for select using (
  bucket_id = 'voice' and (storage.foldername(name))[1] in (select public.my_household_ids()::text));
create policy "hh insert voice" on storage.objects for insert with check (
  bucket_id = 'voice' and (storage.foldername(name))[1] in (select public.my_household_ids()::text));
create policy "hh update voice" on storage.objects for update using (
  bucket_id = 'voice' and (storage.foldername(name))[1] in (select public.my_household_ids()::text))
  with check (
  bucket_id = 'voice' and (storage.foldername(name))[1] in (select public.my_household_ids()::text));
create policy "hh delete voice" on storage.objects for delete using (
  bucket_id = 'voice' and (storage.foldername(name))[1] in (select public.my_household_ids()::text));
