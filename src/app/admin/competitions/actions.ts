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
  mark_out_of: number;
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
  // Ten, fifty or a hundred, and nothing else: the database keeps the
  // same three, and the judge screens draw their steppers from it. (D106)
  if (![10, 50, 100].includes(payload.mark_out_of)) {
    return { error: "Marks have to be out of 10, 50 or 100." };
  }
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
    mark_out_of: payload.mark_out_of,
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

  // One game of one name per group. Moving "Frog race" from the boys
  // group to the girls group walks into the girls' own frog race, and the
  // database says so in a sentence with a constraint name in it. Asked
  // here first, so the answer names the game and the group instead.
  const clash = await nameClash(supabase, payload);
  if (clash) return { error: clash };

  if (payload.id) {
    const { error } = await supabase.from("competitions").update(row).eq("id", payload.id);
    if (error) return { error: duplicateMessage(error, payload.name_en) };
  } else {
    const eventId = await getActiveEventId();
    if (!eventId) return { error: "No active event." };
    const { error } = await supabase.from("competitions").insert({ ...row, event_id: eventId });
    if (error) {
      // The unique index on (event, category, English name) catches a
      // duplicate added by two people at once, which a form cannot.
      if (error.code === "23505") return { error: "That competition already exists in this group." };
      return { error: duplicateMessage(error, payload.name_en) };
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

  // The foreign keys cascade. Every registration, every team, every team
  // member and every result would go with the competition, and the only
  // thing standing in the way is a trigger that refuses to delete a
  // PUBLISHED result. A winner an organiser recorded an hour ago and sent
  // up for approval is not published yet, so it would have gone without a
  // word - the organiser's work, with nothing on screen to say it had
  // happened. Asked here first. (D103)
  const { count: withResults } = await supabase
    .from("results")
    .select("id", { count: "exact", head: true })
    .eq("competition_id", id);

  if (withResults) {
    return {
      error:
        `There ${withResults === 1 ? "is a winner" : `are ${withResults} winners`} recorded for this ` +
        `competition. Withdraw or send back the result first, then remove it.`,
    };
  }

  const { error } = await supabase.from("competitions").delete().eq("id", id);
  if (error) return { error: "This competition could not be removed. Try again." };

  revalidatePath("/admin/competitions");
  redirect("/admin/competitions");
}


type Db = NonNullable<Awaited<ReturnType<typeof supabaseSSR>>>;

/**
 * Is there already a game of this name in this group?
 *
 * Two of the same name in one group would be unreadable on the public
 * programme anyway, so the rule is right. What was wrong was being told
 * about it in the database's words.
 */
async function nameClash(
  supabase: Db,
  payload: Pick<Payload, "id" | "name_en" | "name_ta" | "category_id">,
): Promise<string | null> {
  const eventId = await getActiveEventId();
  if (!eventId) return null;

  let query = supabase
    .from("competitions")
    .select("id, name_ta, categories ( name_ta, name_en )")
    .eq("event_id", eventId)
    .eq("category_id", payload.category_id)
    .eq("name_en", payload.name_en.trim());

  if (payload.id) query = query.neq("id", payload.id);

  const { data } = await query.limit(1).maybeSingle();
  if (!data) return null;

  const group =
    (data.categories as unknown as { name_en?: string } | null)?.name_en ?? "that group";
  return `There is already a "${payload.name_en.trim()}" in ${group}. Give this one a different name, or pick another group.`;
}

/** The same thing said again, in case two admins save at the same moment. */
function duplicateMessage(error: { code?: string; message: string }, name: string): string {
  if (error.code === "23505") {
    return `There is already a "${name.trim()}" in that group. Give this one a different name, or pick another group.`;
  }
  return error.message;
}
