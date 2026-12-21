-- ============================================================================
-- 036 — Pollyanna Press: the morning timer gets its own key
-- Run in Supabase → SQL Editor. Safe to re-run.
--
-- The timer used to sign in with app.service_role_key, which is not set on
-- this database, so its calls were turned away. Now the database makes a
-- random key of its own and keeps it in a table nobody but the server can
-- read. The timer sends that key; the paper function checks it against the
-- same table. Nobody has to copy a secret anywhere.
-- ============================================================================

create table if not exists public.porch_press_cron (
  id   boolean primary key default true check (id),
  key  text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
);
alter table public.porch_press_cron enable row level security;   -- no policies: the server only
revoke all on public.porch_press_cron from anon, authenticated;
insert into public.porch_press_cron (id) values (true) on conflict (id) do nothing;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'pollyanna-press-morning') then
    perform cron.unschedule('pollyanna-press-morning');
  end if;
end $$;

-- Hourly from 3 AM to 10 AM Eastern (8 to 15 UTC). The function itself waits for
-- 4 AM in Millerton and does nothing once the day's paper is written. The bearer
-- below is the app's public key, which only gets the call through the front door.
select cron.schedule(
  'pollyanna-press-morning',
  '0 8-15 * * *',
  $$
  select net.http_post(
    url := 'https://jzpipxvxrtdhmsdkveog.supabase.co/functions/v1/pollyanna-press',
    headers := jsonb_build_object(
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp6cGlweHZ4cnRkaG1zZGt2ZW9nIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk3NTE1MjUsImV4cCI6MjA4NTMyNzUyNX0.7mm0ts91y0leGKLFCgRk6KJitah3V5WJZdiD_gHL57o',
      'x-press-key', (select key from public.porch_press_cron),
      'Content-Type', 'application/json'
    ),
    body := jsonb_build_object('source', 'cron'),
    timeout_milliseconds := 20000
  );
  $$
);
