"use server";

import { revalidatePath } from "next/cache";
import { requireRoleOrThrow } from "@/lib/auth/guard";
import { supabaseSSR } from "@/lib/supabase/server";

/**
 * Approves every pending result for one competition, in one go.
 *
 * Per competition rather than per row on purpose: 1st, 2nd and 3rd of one
 * race are one decision, and approving them one at a time invites a list
 * that is half public and half not.
 */
export async function approveCompetition(competitionId: string): Promise<{ ok: true } | { error: string }> {
  const user = await requireRoleOrThrow("admin");
  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  const { error } = await supabase
    .from("results")
    .update({ status: "published", approved_by: user.id, approved_at: new Date().toISOString() })
    .eq("competition_id", competitionId)
    .eq("status", "pending_approval");

  if (error) return { error: error.message };

  revalidatePath("/admin/approvals");
  revalidatePath("/admin");
  revalidatePath("/");
  return { ok: true };
}

/** Hands it back to the organiser to fix, without anything becoming public. */
export async function sendBack(competitionId: string): Promise<{ ok: true } | { error: string }> {
  await requireRoleOrThrow("admin");
  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  const { error } = await supabase
    .from("results")
    .update({ status: "draft" })
    .eq("competition_id", competitionId)
    .eq("status", "pending_approval");

  if (error) return { error: error.message };

  revalidatePath("/admin/approvals");
  return { ok: true };
}

/**
 * Corrects a result that is already public. The reason is required here,
 * and required again by the database — which is what makes it true rather
 * than merely asked for.
 */
export async function correctResult(
  id: string,
  name: string,
  father: string,
  reason: string,
): Promise<{ ok: true } | { error: string }> {
  await requireRoleOrThrow("admin");
  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  if (!reason.trim()) return { error: "A reason is needed." };
  if (!name.trim()) return { error: "A name is needed." };

  const { error } = await supabase
    .from("results")
    .update({
      free_text_name: name.trim(),
      free_text_father_name: father.trim() || null,
      correction_reason: reason.trim(),
    })
    .eq("id", id);

  if (error) return { error: error.message };

  revalidatePath("/admin/approvals");
  revalidatePath("/");
  return { ok: true };
}


/**
 * Takes a published result back off the public page.
 *
 * Correcting was the only thing on offer, and it edits a typed name in
 * place. That is no use when the wrong person was announced, or when a
 * whole rangoli list went out on marks that then needed fixing - those
 * need the row gone from the page, not reworded.
 *
 * Nothing is deleted. The row returns to the approval queue it came
 * from, carrying the reason, and the audit log holds what the village
 * saw and when it stopped. Republishing is the ordinary approve press.
 */
export async function withdrawResult(
  id: string,
  reason: string,
): Promise<{ ok: true } | { error: string }> {
  await requireRoleOrThrow("admin");

  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  const { data, error } = await supabase.rpc("withdraw_result", {
    p_id: id,
    p_reason: reason,
  });

  if (error) return { error: error.message };
  if (data === false) return { error: "That result is no longer published." };

  revalidatePath("/admin/approvals");
  revalidatePath("/admin");
  revalidatePath("/results");
  revalidatePath("/");
  return { ok: true };
}

/**
 * A whole competition's published result, taken back in one press.
 *
 * The rangoli case: forty-one rows went out together and must come back
 * together, because a half-list on the public page is worse than either
 * whole state.
 */
export async function withdrawCompetition(
  competitionId: string,
  reason: string,
): Promise<{ ok: true; n: number } | { error: string }> {
  await requireRoleOrThrow("admin");

  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  const { data, error } = await supabase.rpc("withdraw_competition", {
    p_competition_id: competitionId,
    p_reason: reason,
  });

  if (error) return { error: error.message };

  revalidatePath("/admin/approvals");
  revalidatePath("/admin/rangoli");
  revalidatePath("/admin");
  revalidatePath("/results");
  revalidatePath("/");
  return { ok: true, n: (data as number) ?? 0 };
}
