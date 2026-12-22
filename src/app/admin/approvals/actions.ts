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
