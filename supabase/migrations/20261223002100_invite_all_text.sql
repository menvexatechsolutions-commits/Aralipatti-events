-- =====================================================================
-- Every word on the public page belongs to the admin.
--
-- Up to now the eyebrow, welcome, programme heading, gift note, closing,
-- organiser and contact were the admin's, but the rest was fixed text
-- inside the app: the village name, the big title on the poster, the
-- winner-list button, and the two lines over the donation board. If the
-- admin wanted the title to read differently, or the button to say
-- something else, it needed a code change and a deployment.
--
-- These are seeded with exactly what the page says today, so nothing on
-- the poster moves when this runs. The difference is that from now on
-- they are rows in a table the admin can edit.
--
-- The app's own wording stays in the app: field labels, the sign-in
-- button, "times announced later". Those are not the invitation, they
-- are the furniture around it.
-- =====================================================================

insert into settings (key, value) values
  -- The line above the big title: where the village is.
  ('invite_place_ta',        '"அரளிப்பட்டி, சிவகங்கை"'::jsonb),
  ('invite_place_en',        '"Aralipatti, Sivagangai"'::jsonb),

  -- The big title itself. The year lives inside this text, so whoever
  -- changes the event's dates should change this line too.
  ('invite_title_ta',        '"அரளிப்பட்டி பொங்கல் 2027"'::jsonb),
  ('invite_title_en',        '"Aralipatti Pongal 2027"'::jsonb),

  -- The button at the foot of the page, and the small line under it.
  ('invite_cta_ta',          '"வெற்றியாளர் பட்டியல் காண"'::jsonb),
  ('invite_cta_en',          '"See the winner list"'::jsonb),
  ('invite_cta_sub_ta',      '"போட்டி முடிந்தவுடன் முடிவுகள் இங்கே வெளியிடப்படும்"'::jsonb),
  ('invite_cta_sub_en',      '"Results appear here as soon as each competition finishes"'::jsonb),

  -- The two lines over the donation board. Only seen when the board is
  -- open; harmless to set when it is not.
  ('invite_donors_title_ta', '"நன்கொடை அளித்தவர்கள்"'::jsonb),
  ('invite_donors_title_en', '"Those who gave"'::jsonb),
  ('invite_donors_note_ta',  '"இந்த விழா நடக்க உதவியவர்கள். மிக்க நன்றி."'::jsonb),
  ('invite_donors_note_en',  '"The people who made this festival possible. With thanks."'::jsonb)
on conflict (key) do nothing;
