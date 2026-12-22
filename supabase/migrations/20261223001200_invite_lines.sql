-- =====================================================================
-- The invitation is the admin's to design.
--
-- The programme was being computed from `competitions.scheduled_at`, which
-- meant the admin could not write "tea at 4" or leave a line out, and that
-- is the wrong way round: this page is the village's invitation, not a
-- report of the database.
--
-- `invite_lines` holds whatever the admin writes — an ordered list of
-- {when, what}, each in Tamil and English. The competition list is still
-- one button away as a starting point, but after that the words are
-- theirs. An empty list falls back to the competitions, so a page that
-- nobody has edited yet is still a usable invitation.
--
-- Re-runnable.
-- =====================================================================

insert into settings (key, value) values
  ('invite_lines',   '[]'::jsonb),
  ('invite_eyebrow_ta', '"அன்புடன் அழைக்கிறோம்"'::jsonb),
  ('invite_eyebrow_en', '"You are warmly invited"'::jsonb),
  ('invite_heading_ta', '"போட்டி நிகழ்ச்சி நிரல்"'::jsonb),
  ('invite_heading_en', '"Programme of competitions"'::jsonb),
  ('invite_closing_ta', '""'::jsonb),
  ('invite_closing_en', '""'::jsonb)
on conflict (key) do nothing;
