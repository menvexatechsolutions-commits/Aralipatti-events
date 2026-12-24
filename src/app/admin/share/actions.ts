"use server";

import { revalidatePath } from "next/cache";
import { requireRoleOrThrow } from "@/lib/auth/guard";
import { supabaseSSR } from "@/lib/supabase/server";
import { getActiveEventId } from "@/lib/db/competitions";
import { programmeFromCompetitions } from "@/lib/invite";

/**
 * Every piece of writing on the public page, in the order it appears
 * there. The admin edits the page from top to bottom; this list is what
 * makes that possible, and the editor follows the same order on purpose.
 *
 * The app's own wording is deliberately not here: field labels, the
 * sign-in button, "times announced later". Those are the furniture
 * around the invitation, not the invitation.
 */
const TEXT_KEYS = [
  "invite_eyebrow_ta",
  "invite_eyebrow_en",
  "invite_place_ta",
  "invite_place_en",
  "invite_title_ta",
  "invite_title_en",
  "invite_welcome_ta",
  "invite_welcome_en",
  "invite_heading_ta",
  "invite_heading_en",
  "invite_gift_ta",
  "invite_gift_en",
  "invite_closing_ta",
  "invite_closing_en",
  "invite_donors_title_ta",
  "invite_donors_title_en",
  "invite_donors_note_ta",
  "invite_donors_note_en",
  "invite_organiser",
  "invite_contact",
  "invite_cta_ta",
  "invite_cta_en",
  "invite_cta_sub_ta",
  "invite_cta_sub_en",
] as const;

export type InviteKey = (typeof TEXT_KEYS)[number];

export type Line = { whenTa: string; whenEn: string; whatTa: string; whatEn: string };

/**
 * Saves the invitation: the admin's words and the admin's lines.
 *
 * The contact number goes on a page anyone with the link can open, so it
 * is checked like one — ten digits or nothing. A half-typed number on a
 * printed poster is worse than no number, because people try it.
 */
export async function saveInvitation(
  values: Record<InviteKey, string>,
  lines: Line[],
): Promise<{ ok: true } | { error: string }> {
  await requireRoleOrThrow("admin");
  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  const contact = values.invite_contact.replace(/\D/g, "");
  if (contact && !/^[6-9][0-9]{9}$/.test(contact)) {
    return { error: "That does not look like a 10-digit mobile number." };
  }

  // A line with nothing written in it is not a line.
  const kept = lines
    .map((l) => ({
      whenTa: l.whenTa.trim(), whenEn: l.whenEn.trim(),
      whatTa: l.whatTa.trim(), whatEn: l.whatEn.trim(),
    }))
    .filter((l) => l.whatTa || l.whatEn);

  const rows = [
    ...TEXT_KEYS.map((key) => ({
      key,
      value: JSON.stringify(key === "invite_contact" ? contact : values[key].trim()),
    })),
    { key: "invite_lines", value: JSON.stringify(kept) },
  ];

  const { error } = await supabase.from("settings").upsert(rows, { onConflict: "key" });
  if (error) return { error: error.message };

  revalidatePath("/");
  revalidatePath("/admin/share");
  return { ok: true };
}

/**
 * The competition list, turned into lines the admin can then edit.
 *
 * A starting point only — once these are in the editor they are ordinary
 * text, and changing a competition's time later will not reach back and
 * rewrite them.
 */
export async function linesFromCompetitions(): Promise<Line[]> {
  await requireRoleOrThrow("admin");
  const supabase = await supabaseSSR();
  if (!supabase) return [];

  const eventId = await getActiveEventId();
  if (!eventId) return [];

  const [{ data: competitions }, { data: categories }] = await Promise.all([
    supabase
      .from("competitions")
      .select("name_ta, name_en, scheduled_at, category_id")
      .eq("event_id", eventId),
    supabase.from("categories").select("id, name_ta, name_en").eq("event_id", eventId),
  ]);

  return programmeFromCompetitions(competitions ?? [], categories ?? []).map((l) => {
    const [whenTa, whenEn] = l.when.split("\u0000");
    const [whatTa, whatEn] = l.what.split("\u0000");
    return {
      whenTa: whenTa ?? "", whenEn: whenEn ?? whenTa ?? "",
      whatTa: whatTa ?? "", whatEn: whatEn ?? whatTa ?? "",
    };
  });
}

/**
 * The event's own name and dates.
 *
 * These are on the poster everybody reads, so they have to be the
 * admin's. Until now the dates were a line of fixed text in the app's
 * own wording, which meant changing the event changed nothing the
 * village could see. (D70)
 */
export async function saveEvent(input: {
  name: string;
  start_date: string;
  end_date: string;
}): Promise<{ ok: true } | { error: string }> {
  await requireRoleOrThrow("admin");

  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  const name = input.name.trim();
  if (!name) return { error: "The event needs a name." };

  const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
  if (!isDate(input.start_date)) return { error: "Give a starting date." };
  if (!isDate(input.end_date)) return { error: "Give an ending date." };
  if (input.end_date < input.start_date) {
    return { error: "The event cannot end before it starts." };
  }

  const eventId = await getActiveEventId();
  if (!eventId) return { error: "No event is running." };

  const { error, count } = await supabase
    .from("events")
    .update(
      {
        name,
        start_date: input.start_date,
        end_date: input.end_date,
        // The year on the poster follows the date it starts, so the two
        // can never disagree.
        year: Number(input.start_date.slice(0, 4)),
      },
      { count: "exact" },
    )
    .eq("id", eventId);

  if (error) return { error: error.message };
  if (!count) return { error: "Nothing changed." };

  revalidatePath("/");
  revalidatePath("/admin/share");
  revalidatePath("/results");
  return { ok: true };
}
