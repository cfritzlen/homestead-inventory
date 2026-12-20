-- Porchlight: messages the cardinal carries between the family and Mama K's porch
-- (cardinal.html sends, porch.html receives and answers). One row per
-- message, either way. Photos and voice notes live in the private Storage
-- bucket "porch" at {household_id}/{message_id}/..., walled off per household
-- like family-docs.
-- Run in Supabase → SQL Editor. Safe to re-run.

create table if not exists public.porch_messages (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  direction     text not null check (direction in ('to_porch', 'from_porch')),
  from_name     text not null,
  body          text,                               -- the written part, if any
  photos        text[] not null default '{}',       -- Storage paths in the porch bucket
  voice_path    text,                               -- Storage path of the voice note, if any
  voice_seconds numeric,
  reply_to      uuid references public.porch_messages(id) on delete set null,
  deliver_at    timestamptz not null default now(), -- the cardinal does not arrive before this
  created_at    timestamptz not null default now(),
  landed_at     timestamptz,                        -- the cardinal reached the porch
  opened_at     timestamptz                         -- she opened it (or, for a reply, the family did)
);

create index if not exists porch_messages_household_time
  on public.porch_messages (household_id, created_at desc);

-- Fill household_id from the signed-in member
drop trigger if exists trg_default_household_porch_messages on public.porch_messages;
create trigger trg_default_household_porch_messages
  before insert on public.porch_messages
  for each row execute function public.default_household();

alter table public.porch_messages enable row level security;

drop policy if exists "household porch messages" on public.porch_messages;
create policy "household porch messages" on public.porch_messages
  for all using (household_id in (select public.my_household_ids()))
  with check (household_id in (select public.my_household_ids()));

-- Photos and voice notes
insert into storage.buckets (id, name, public)
values ('porch', 'porch', false)
on conflict (id) do nothing;

drop policy if exists "hh read porch"   on storage.objects;
drop policy if exists "hh insert porch" on storage.objects;
drop policy if exists "hh delete porch" on storage.objects;

create policy "hh read porch" on storage.objects for select using (
  bucket_id = 'porch' and (storage.foldername(name))[1] in (select public.my_household_ids()::text));
create policy "hh insert porch" on storage.objects for insert with check (
  bucket_id = 'porch' and (storage.foldername(name))[1] in (select public.my_household_ids()::text));
create policy "hh delete porch" on storage.objects for delete using (
  bucket_id = 'porch' and (storage.foldername(name))[1] in (select public.my_household_ids()::text));
