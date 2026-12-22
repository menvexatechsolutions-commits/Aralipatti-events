-- =====================================================================
-- Phase 5 — what the public may read
--
-- Two fixes and the invitation's own text.
--
-- 1. `rangoli_standings` was left executable by the public. Postgres
--    grants EXECUTE to PUBLIC on every new function, so revoking it from
--    `anon` alone is not enough — the grant to PUBLIC still applies. As
--    it stood, the averages would have become readable the moment the
--    last judge team pressed finish, before the admin had approved
--    anything. That is D12 ("results are not public until the admin
--    approves them") going out through a side door.
--
--    The public gets the rangoli ranking the same way it gets every other
--    result: from approved rows in `results`.
--
-- 2. The invitation's words live in `settings`, so the admin can change
--    the welcome, the contact and the gift line without a deploy. They
--    are already readable by the public (key and value only).
--
-- Re-runnable.
-- =====================================================================

revoke all on function rangoli_standings(uuid) from public, anon;
revoke all on function rangoli_ties(uuid, int) from public, anon;
revoke all on function rangoli_progress(uuid) from public, anon;
revoke all on function find_similar_houses(uuid, text, text, text) from public, anon;

grant execute on function rangoli_standings(uuid), rangoli_ties(uuid, int),
                          rangoli_progress(uuid) to authenticated;
grant execute on function find_similar_houses(uuid, text, text, text) to authenticated;


-- The invitation, in the admin's own words. Tamil and English side by
-- side, because the page offers both and a half-translated invitation
-- reads worse than none.
insert into settings (key, value) values
  ('invite_welcome_ta', '"ஊர் மக்கள் அனைவரும், வெளியூரில் வசிக்கும் நம் உறவினர்களும் கலந்து கொண்டு விழாவைச் சிறப்பிக்குமாறு அன்புடன் அழைக்கிறோம்."'::jsonb),
  ('invite_welcome_en', '"Everyone from the village, and all our relatives living away from it, are warmly invited to join us and make the festival a happy one."'::jsonb),
  ('invite_gift_ta',    '"கோலம் போடும் அனைத்து வீடுகளுக்கும் பரிசு உண்டு. வெற்றியாளர்களுக்குப் பெரிய பரிசுகள்."'::jsonb),
  ('invite_gift_en',    '"Every house that makes a rangoli receives a gift. Big prizes for the winners."'::jsonb),
  ('invite_organiser',  '""'::jsonb),      -- the group's name, filled in by the admin
  ('invite_contact',    '""'::jsonb)       -- a phone number the admin chooses to publish
on conflict (key) do nothing;
