-- ============================================================================
-- 037 — Pollyanna Press: the whole story, read aloud too
-- Run in Supabase → SQL Editor. Safe to re-run.
--
-- Besides the short version's recording (audio_path, migration 035), each
-- morning's paper also gets a recording of the whole lead story
-- (audio_full_path, a file in the private "porch" bucket under
-- <household>/press/<date>-full.mp3). Listen plays whichever version is on
-- her screen: the whole story, or the short one after Short version.
--
-- Run this BEFORE the pages that ask for the new column go out.
-- ============================================================================

alter table public.porch_press add column if not exists audio_full_path text;
