"use server";

import { revalidatePath } from "next/cache";
import { requireRoleOrThrow } from "@/lib/auth/guard";
import { supabaseSSR } from "@/lib/supabase/server";

export type WinnerInput = { position: number; name: string; father: string };

/**
 * Replaces the winners for one competition and sends them for approval.
 *
 * Written as replace-all rather than row-by-row because that is how the
 * screen behaves: the organiser fixes the list until it is right, then
 * sends it once. Half-sent state is the thing to avoid on a field with a
 * queue of children waiting.
 */
export async function submitWinners(
  competitionId: string,
  winners: WinnerInput[],
): Promise<{ ok: true } | { error: string }> {
  const user = await requireRoleOrThrow("organiser", "admin");

  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  const { data: competition } = await supabase
    .from("competitions")
    .select("id, max_prize_places, organiser_id")
    .eq("id", competitionId)
    .maybeSingle();

  if (!competition) return { error: "That competition no longer exists." };
  if (user.role === "organiser" && competition.organiser_id !== user.id) {
    return { error: "This competition is not yours." };
  }

  const cleaned = winners
    .filter((w) => w.name.trim())
    .map((w) => ({ ...w, name: w.name.trim(), father: w.father.trim() }));

  if (cleaned.length === 0) return { error: "Nothing to send yet." };
  if (cleaned.some((w) => w.position > competition.max_prize_places)) {
    return { error: `This competition records at most ${competition.max_prize_places} places.` };
  }
  if (new Set(cleaned.map((w) => w.position)).size !== cleaned.length) {
    return { error: "Two winners cannot share a place." };
  }

  // Anything already published stays put. A correction to a published
  // result goes through the admin, with a reason, and never through here.
  const { data: existing } = await supabase
    .from("results")
    .select("id, status")
    .eq("competition_id", competitionId);

  if ((existing ?? []).some((r) => r.status === "published")) {
    return { error: "These results are already published. Ask the admin to correct them." };
  }

  const toRemove = (existing ?? []).map((r) => r.id);
  if (toRemove.length > 0) {
    const { error } = await supabase.from("results").delete().in("id", toRemove);
    if (error) return { error: error.message };
  }

  const { error } = await supabase.from("results").insert(
    cleaned.map((w) => ({
      competition_id: competitionId,
      position: w.position,
      free_text_name: w.name,
      free_text_father_name: w.father || null,
      status: "pending_approval" as const,
      recorded_by: user.id,
    })),
  );

  if (error) return { error: error.message };

  revalidatePath("/organiser");
  revalidatePath(`/organiser/${competitionId}`);
  revalidatePath("/admin/approvals");
  return { ok: true };
}
