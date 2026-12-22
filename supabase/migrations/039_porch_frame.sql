-- ============================================================================
-- 039 — The picture frame's own key
-- Run in Supabase → SQL Editor. Safe to re-run.
--
-- Mama K's frame is not a family member and never signs in. It makes a long
-- random key for itself the first time it starts and keeps it inside the app.
-- This table holds only a scrambled copy (sha-256) of that key, next to the
-- household the frame belongs to. The edge function "porch-frame" is the one
-- thing that reads it: the frame sends its key, the function scrambles it the
-- same way and looks for a match, and then answers a short fixed list of
-- questions for that household only (messages for the porch, the paper, the
-- calendar, her replies). The frame cannot see anything else in the database.
--
-- To let a frame in: add a row with the scrambled key the frame shows.
-- To shut a frame out (lost, sold, replaced): set revoked_at, or delete the row.
-- ============================================================================

create table if not exists public.porch_frames (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  name          text not null default 'Porch frame',
  key_hash      text not null unique check (key_hash ~ '^[0-9a-f]{64}$'),   -- sha-256 of the frame's key, never the key
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz,                         -- the last time this frame asked for anything
  revoked_at    timestamptz                          -- set to shut this frame out
);

-- The server only: no policies, so no signed-in person and no stranger can read
-- or change this table through the app. The family manages it here in the SQL Editor.
alter table public.porch_frames enable row level security;
revoke all on public.porch_frames from anon, authenticated;
