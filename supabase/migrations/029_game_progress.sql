-- Games: saved progress, one row per game per household, so every phone and
-- tablet picks up where the last one left off. The page (assets/game-sync.js)
-- stores the game's own save data as-is in `data`.
-- Run in Supabase → SQL Editor. Safe to re-run.

create table if not exists public.game_progress (
  household_id uuid not null references public.households(id) on delete cascade,
  game         text not null,
  data         jsonb not null default '{}'::jsonb,
  updated_at   timestamptz not null default now(),
  primary key (household_id, game)
);

-- Fill household_id from the signed-in member
drop trigger if exists trg_default_household_game_progress on public.game_progress;
create trigger trg_default_household_game_progress
  before insert on public.game_progress
  for each row execute function public.default_household();

alter table public.game_progress enable row level security;

drop policy if exists "household game progress" on public.game_progress;
create policy "household game progress" on public.game_progress
  for all using (household_id in (select public.my_household_ids()))
  with check (household_id in (select public.my_household_ids()));
