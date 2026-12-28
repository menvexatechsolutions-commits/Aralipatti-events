-- =====================================================================
-- D80 — a published result can be taken back
--
-- It could be corrected and it could not be withdrawn. Correcting works
-- for a typed name - a race where "Kavitha" should read "Kavitya" - and
-- does nothing for the two cases that actually frighten an admin:
--
--   the wrong person was announced, and the right one is someone else
--   the whole rangoli list went out before a team's marks were fixed
--
-- Both need the row off the public page, not edited in place.
--
-- Withdrawing does not delete anything. The row goes back to the
-- approval queue, where it came from: status 'pending_approval',
-- approved_by and approved_at cleared, correction_reason holding why.
-- The audit trigger writes the before and after, so what the village saw
-- and when it stopped seeing it are both on the record. Republishing is
-- the ordinary approve button, or for rangoli the ordinary publish
-- press.
--
-- The reason is not optional. The trigger from batch 1.6 already refuses
-- to change a published row without one; this asks for it up front so
-- the refusal is never a surprise.
--
-- Re-runnable.
-- =====================================================================

/**
 * One result off the page: a single winner announced wrongly.
 */
create or replace function withdraw_result(p_id uuid, p_reason text)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_reason text := btrim(coalesce(p_reason, ''));
  v_rows   int;
begin
  if not (is_admin() and is_active_user()) then
    raise exception 'Only an admin can withdraw a published result.';
  end if;

  if char_length(v_reason) < 3 then
    raise exception 'Say why it is being withdrawn. It goes on the record (D5).';
  end if;

  update results
     set status            = 'pending_approval',
         approved_by       = null,
         approved_at       = null,
         correction_reason = v_reason
   where id = p_id
     and status = 'published';

  get diagnostics v_rows = row_count;
  return v_rows > 0;
end $$;

revoke execute on function withdraw_result(uuid, text) from public, anon;
grant execute on function withdraw_result(uuid, text) to authenticated;


/**
 * A whole competition's result off the page.
 *
 * This is the rangoli case. Forty-one rows went out together and they
 * come back together: withdrawing them one at a time would leave the
 * village looking at a half-list, which is worse than either state.
 *
 * It also unblocks reopening a judge team (D74), which is refused while
 * a published result stands on those marks - which is the whole reason
 * an admin would be here.
 */
create or replace function withdraw_competition(p_competition_id uuid, p_reason text)
returns int
language plpgsql security definer set search_path = public as $$
declare
  v_reason text := btrim(coalesce(p_reason, ''));
  v_rows   int;
begin
  if not (is_admin() and is_active_user()) then
    raise exception 'Only an admin can withdraw a published result.';
  end if;

  if char_length(v_reason) < 3 then
    raise exception 'Say why it is being withdrawn. It goes on the record (D5).';
  end if;

  update results
     set status            = 'pending_approval',
         approved_by       = null,
         approved_at       = null,
         correction_reason = v_reason
   where competition_id = p_competition_id
     and status = 'published';

  get diagnostics v_rows = row_count;
  return v_rows;
end $$;

revoke execute on function withdraw_competition(uuid, text) from public, anon;
grant execute on function withdraw_competition(uuid, text) to authenticated;
