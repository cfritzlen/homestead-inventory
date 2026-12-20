-- Porchlight: a message can carry one short video as well as photos and a voice
-- note. cardinal.html makes the clip small on the sender's phone first (at most
-- 45 seconds, 960 pixels on the long side, MP4 or WebM) so that Mama K's frame,
-- an older tablet, can play it. The file lives beside the photos in the private
-- Storage bucket "porch" at {household_id}/{message_id}/video.mp4 (or .webm);
-- the bucket and its rules from migration 032 already cover it.
-- Run in Supabase → SQL Editor. Safe to re-run.

alter table public.porch_messages
  add column if not exists video_path    text,      -- Storage path of the video, if any
  add column if not exists video_seconds numeric;   -- how long it runs

-- Tell the API about the new columns straight away (otherwise it can take a
-- minute before cardinal.html is allowed to fill them in).
notify pgrst, 'reload schema';
