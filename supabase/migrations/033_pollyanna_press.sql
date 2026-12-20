-- Porchlight: the Pollyanna Press, a small paper of good news that is waiting on
-- Mama K's porch each morning. The edge function "pollyanna-press" searches the
-- news, writes the day's edition in its own words and saves it here; porch.html
-- shows the newest one.
--
-- Needs pg_cron + pg_net enabled and app.service_role_key set, the same as the
-- daily mail scan (see docs/phase2-setup.md, steps 7 and 8).
-- Run in Supabase → SQL Editor. Safe to re-run.

create table if not exists public.porch_press (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  edition_date  date not null,                       -- the day in Millerton
  headline      text not null,
  body          text[] not null,                     -- the lead story, one paragraph each
  source_name   text not null,                       -- who reported the lead story
  source_url    text,
  briefs        jsonb not null default '[]'::jsonb,  -- [{headline, text, source_name, source_url}]
  status        text not null default 'published' check (status in ('published', 'held')),
  model         text,
  created_at    timestamptz not null default now(),
  unique (household_id, edition_date)
);

alter table public.porch_press enable row level security;

-- The family reads the paper; only the 4 AM job (service role) writes it.
drop policy if exists "household reads press" on public.porch_press;
create policy "household reads press" on public.porch_press
  for select using (household_id in (select public.my_household_ids()));

-- One row per family that takes the paper.
--   enabled = false stops the paper.
--   hold    = true keeps each new edition back (status 'held') until someone
--             sets it to 'published'.
create table if not exists public.porch_press_settings (
  household_id  uuid primary key references public.households(id) on delete cascade,
  enabled       boolean not null default true,
  hold          boolean not null default false,
  last_run_at   timestamptz,
  last_error    text                                 -- why the last try failed, if it did
);

alter table public.porch_press_settings enable row level security;

drop policy if exists "household press settings" on public.porch_press_settings;
create policy "household press settings" on public.porch_press_settings
  for select using (household_id in (select public.my_household_ids()));

-- Every family that already uses the porch takes the paper.
insert into public.porch_press_settings (household_id)
select distinct household_id from public.porch_messages
on conflict (household_id) do nothing;

-- The timer. 4 AM in Millerton is 08:00 UTC in summer and 09:00 UTC in winter,
-- so the job knocks every hour from 08:00 to 12:00 UTC. The function does
-- nothing before 4 AM Millerton time or once today's edition exists, so the
-- later knocks only matter when an earlier try failed.
create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'pollyanna-press-morning') then
    perform cron.unschedule('pollyanna-press-morning');
  end if;
end $$;

select cron.schedule(
  'pollyanna-press-morning',
  '0 8-12 * * *',
  $$
  select net.http_post(
    url := 'https://jzpipxvxrtdhmsdkveog.supabase.co/functions/v1/pollyanna-press',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || current_setting('app.service_role_key', true),
      'Content-Type', 'application/json'
    ),
    body := jsonb_build_object('source', 'cron')
  );
  $$
);
