"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRoleOrThrow } from "@/lib/auth/guard";
import { supabaseSSR } from "@/lib/supabase/server";
import { getActiveEventId } from "@/lib/db/competitions";

type Payload = {
  id?: string;
  category_id: string;
  name_ta: string;
  name_en: string;
  type: string;
  max_prize_places: number;
  big_prize_places: number;
  participation_gift: boolean;
  participation_gift_count: number;
  team_format: string;
  organiser_id: string | null;
  venue: string | null;
  scheduled_at: string | null;
  rules_ta: string | null;
  rules_en: string | null;
};

/**
 * Saves a competition. The checks here repeat ones the database already
 * makes, on purpose: the database gives the last word, this gives a
 * readable message instead of a constraint name.
 */
export async function saveCompetition(payload: Payload): Promise<{ ok: true } | { error: string }> {
  await requireRoleOrThrow("admin");

  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  if (!payload.name_ta.trim() || !payload.name_en.trim()) return { error: "A name is needed in both languages." };
  if (!payload.category_id) return { error: "Pick a group." };
  if (payload.max_prize_places < 1 || payload.max_prize_places > 200) return { error: "Places must be between 1 and 200." };
  if (payload.big_prize_places > payload.max_prize_places) {
    return { error: "There cannot be more big prizes than places." };
  }
  if (payload.type !== "team" && payload.team_format !== "none") {
    return { error: "Only a team competition has a team format." };
  }

  const row = {
    category_id: payload.category_id,
    name_ta: payload.name_ta.trim(),
    name_en: payload.name_en.trim(),
    type: payload.type,
    max_prize_places: payload.max_prize_places,
    big_prize_places: payload.big_prize_places,
    participation_gift: payload.participation_gift,
    participation_gift_count: payload.participation_gift ? payload.participation_gift_count : 0,
    team_format: payload.type === "team" ? payload.team_format : "none",
    organiser_id: payload.organiser_id,
    venue: payload.venue?.trim() || null,
    scheduled_at: payload.scheduled_at || null,
    rules_ta: payload.rules_ta?.trim() || null,
    rules_en: payload.rules_en?.trim() || null,
  };

  if (payload.id) {
    const { error } = await supabase.from("competitions").update(row).eq("id", payload.id);
    if (error) return { error: error.message };
  } else {
    const eventId = await getActiveEventId();
    if (!eventId) return { error: "No active event." };
    const { error } = await supabase.from("competitions").insert({ ...row, event_id: eventId });
    if (error) {
      // The unique index on (event, category, English name) catches a
      // duplicate added by two people at once, which a form cannot.
      if (error.code === "23505") return { error: "That competition already exists in this group." };
      return { error: error.message };
    }
  }

  revalidatePath("/admin/competitions");
  revalidatePath("/admin");
  return { ok: true };
}

export async function deleteCompetition(id: string): Promise<{ ok: true } | { error: string }> {
  await requireRoleOrThrow("admin");
  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  // A competition with results must not vanish; the foreign key refuses it
  // and the message says so plainly.
  const { error } = await supabase.from("competitions").delete().eq("id", id);
  if (error) return { error: "This competition already has results, so it cannot be removed." };

  revalidatePath("/admin/competitions");
  redirect("/admin/competitions");
}
