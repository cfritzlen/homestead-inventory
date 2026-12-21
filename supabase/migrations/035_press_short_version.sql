-- ============================================================================
-- 035 — Pollyanna Press: a short version to listen to
-- Run in Supabase → SQL Editor. Safe to re-run.
--
-- Each morning's paper also gets a short, simple telling of the lead story
-- (short_text), and, when a voice key is set, a recording of it (audio_path, a
-- file in the private "porch" bucket under <household>/press/). Mama K can
-- tap Listen on her paper; the kids hear the same recording on Yeti's Porch.
-- ============================================================================

alter table public.porch_press add column if not exists short_text text;
alter table public.porch_press add column if not exists audio_path text;
