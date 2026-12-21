-- ============================================================================
-- 038 — The porch calendar: her own days
-- Run in Supabase → SQL Editor. Safe to re-run.
--
-- The porch shows a month calendar (a tap on the clock). Holidays are worked
-- out on the porch itself; this table holds what she or the family adds:
-- visits, birthdays, appointments and anything else. A birthday (yearly) comes
-- round on the same day every year.
--
-- The porch works without this table: the calendar then shows holidays only,
-- and adding to it says it could not be saved.
-- ============================================================================

create table if not exists public.porch_calendar (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  on_date       date not null,                       -- the day in Millerton
  title         text not null check (char_length(title) between 1 and 80),
  kind          text not null default 'other' check (kind in ('visit', 'birthday', 'appointment', 'other')),
  yearly        boolean not null default false,      -- the same day every year
  created_by    uuid default auth.uid(),
  created_at    timestamptz not null default now()
);

create index if not exists porch_calendar_household_date on public.porch_calendar (household_id, on_date);

alter table public.porch_calendar enable row level security;

drop policy if exists "household porch calendar" on public.porch_calendar;
create policy "household porch calendar" on public.porch_calendar
  for all using (household_id in (select public.my_household_ids()))
  with check (household_id in (select public.my_household_ids()));
