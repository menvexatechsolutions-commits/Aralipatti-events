-- =====================================================================
-- D96 - a stand-in could write a result but could not read one back.
--
-- When the admin names somebody to stand in for an organiser who cannot
-- be there, every other policy asks owns_competition(), which counts
-- stand-ins. This one policy was written before stand-ins existed and
-- still asked the narrow question: is this competition yours?
--
-- The effect on the day would have been ugly and hard to explain. The
-- stand-in opens the winner screen and sees an empty list even when the
-- organiser already wrote three names in. They fill it in again. The
-- replace-all that should have cleared the old rows finds nothing to
-- clear, because it reads through the same blind policy, and the insert
-- then hits results_one_per_place - a unique index on competition and
-- place - and comes back as a database error nobody standing in a field
-- can act on.
--
-- One policy, rewritten to ask the same question every other policy asks.
-- =====================================================================

drop policy if exists results_read_signed_in on results;

create policy results_read_signed_in on results
  for select to authenticated
  using (
    status = 'published'
    or (
      is_active_user()
      and (is_admin() or owns_competition(competition_id))
    )
  );
