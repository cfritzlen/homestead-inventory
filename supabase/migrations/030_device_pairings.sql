-- "Sign in with my phone": a device that is hard to type on (the kiosk) shows
-- a QR code on its login page; a phone that is already signed in scans it and
-- says yes; the kiosk is then signed in. Each row is one such attempt and
-- lives for a few minutes. Only the device-pair edge function touches this
-- table (service role), so RLS is on with no policies.
-- Run in Supabase → SQL Editor. Safe to re-run.

create table if not exists public.device_pairings (
  id          uuid primary key default gen_random_uuid(),
  secret_hash text not null,          -- sha-256 of a secret only the waiting device knows
  token_hash  text,                   -- one-time sign-in code, set when the phone approves
  created_at  timestamptz not null default now()
);

alter table public.device_pairings enable row level security;
