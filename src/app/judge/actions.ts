"use server";

import { revalidatePath } from "next/cache";
import { requireJudgeTeamOrAdminOrThrow, requireJudgeTeamOrThrow } from "@/lib/auth/guard";
import { supabaseSSR } from "@/lib/supabase/server";
import { getActiveEventId } from "@/lib/db/competitions";

export type Match = {
  id: string;
  house_no: string | null;
  owner_name: string;
  street: string | null;
  why: "phone" | "house_no" | "name";
  certainty: "exact" | "similar";
};

/**
 * The two controls, run before a judge adds a house: the mobile number,
 * and the name.
 *
 * The number settles it when it is there. The name is the second control,
 * for the moment somebody mistypes a digit — 9876500011 and 9876500012 are
 * different numbers, so the number alone would cheerfully create the same
 * Murugan twice, and the average would then be taken over a house only one
 * team ever judged.
 */
export async function findHouse(phone: string, name: string, houseNo: string): Promise<Match[]> {
  await requireJudgeTeamOrAdminOrThrow();
  const supabase = await supabaseSSR();
  if (!supabase) return [];

  const eventId = await getActiveEventId();
  if (!eventId) return [];

  const { data } = await supabase.rpc("find_similar_houses", {
    p_event_id: eventId,
    p_phone: phone.replace(/\D/g, "") || null,
    p_name: name.trim() || null,
    p_house_no: houseNo.trim() || null,
  });

  return (data ?? []) as Match[];
}

export async function addHouse(input: {
  phone: string;
  name: string;
  /** The Tamil spelling, if the judge confirmed one. (D109) */
  nameTa?: string;
  houseNo: string;
  street: string;
}): Promise<{ id: string } | { error: string }> {
  await requireJudgeTeamOrAdminOrThrow();
  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  const eventId = await getActiveEventId();
  if (!eventId) return { error: "No active event." };

  const phone = input.phone.replace(/\D/g, "") || null;
  const name = input.name.trim();
  if (!name) return { error: "An owner's name is needed." };
  if (phone && !/^[6-9][0-9]{9}$/.test(phone)) {
    return { error: "That does not look like a 10-digit mobile number." };
  }

  const { data, error } = await supabase
    .from("houses")
    .insert({
      event_id: eventId,
      owner_name: name,
      owner_name_ta: input.nameTa?.trim() || null,
      house_no: input.houseNo.trim() || null,
      street: input.street.trim() || null,
      owner_phone: phone,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") return { error: "Another team has just added this house. Search for it." };
    return { error: error.message };
  }

  revalidatePath("/judge");
  return { id: data.id };
}

/**
 * Saves this team's mark for one house.
 *
 * `mark` null means no kolam here (D22) — recorded as a deliberate
 * "did not enter" rather than a zero, because a zero would drag an
 * average down as if the house had made a bad kolam.
 */
export async function saveMark(houseId: string, mark: number | null): Promise<{ ok: true } | { error: string }> {
  const user = await requireJudgeTeamOrThrow();
  if (!user.judgeTeamId) return { error: "You are not in a judge team." };

  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  if (mark === null) {
    // A policy allows this only while no team has marked the house, so a
    // refusal here means somebody has already given it a mark. RLS blocks
    // a write silently rather than raising, so count the rows to find out.
    const { error, count } = await supabase
      .from("houses")
      .update({ status: "did_not_enter" }, { count: "exact" })
      .eq("id", houseId);

    if (error) return { error: error.message };
    if (!count) {
      return { error: "Another team has already marked this house, so only the admin can change it." };
    }
    revalidatePath("/judge");
    return { ok: true };
  }

  // Out of ten, fifty or a hundred, as the admin set it. The database
  // refuses a mark above the scale as well; this is so the judge is told
  // in their own screen rather than through a thrown error. (D106)
  const { data: comp } = await supabase
    .from("competitions")
    .select("mark_out_of")
    .eq("type", "judged")
    .limit(1)
    .maybeSingle();
  const outOf = Number(comp?.mark_out_of ?? 100);

  // One, not nought. A poor kolam gets a low mark and stays in the
  // competition; a bare doorstep is "no kolam", which keeps the house
  // off the public list and off the other teams' walking list. A
  // nought would do neither, so it is refused here and in the
  // database, and the judge is pointed at the right button. (D110)
  if (mark === 0) {
    return { error: "Nought is not a mark. If the house put out no kolam at all, use the No kolam button." };
  }

  if (!Number.isInteger(mark) || mark < 1 || mark > outOf) {
    return { error: `A mark is 1 to ${outOf}.` };
  }

  // One row per team per house, so arriving twice at the same house
  // corrects the mark instead of adding a second one.
  const { error } = await supabase
    .from("rangoli_scores")
    .upsert(
      { house_id: houseId, judge_team_id: user.judgeTeamId, mark },
      { onConflict: "house_id,judge_team_id" },
    );

  if (error) {
    if (/locked|submitted/i.test(error.message)) {
      return { error: "Your team has already sent its marks, so they cannot be changed." };
    }
    return { error: error.message };
  }

  revalidatePath("/judge");
  return { ok: true };
}

/** Finish and send. One way only: after this the team's marks are fixed. */
export async function submitTeam(): Promise<{ ok: true } | { error: string }> {
  const user = await requireJudgeTeamOrThrow();
  if (!user.judgeTeamId) return { error: "You are not in a judge team." };

  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  // A team that has marked nothing has done nothing, and finishing is
  // one way only. Every other team then waits on a team that will never
  // come back. The screen asks first; this is the part that cannot be
  // got round by a double tap. (D104)
  const { count: marks } = await supabase
    .from("rangoli_scores")
    .select("house_id", { count: "exact", head: true })
    .eq("judge_team_id", user.judgeTeamId);

  if (!marks) {
    return { error: "You have not marked a single house yet. Mark at least one before sending." };
  }

  const { error, count } = await supabase
    .from("judge_teams")
    .update({ submitted_at: new Date().toISOString() }, { count: "exact" })
    .eq("id", user.judgeTeamId)
    .is("submitted_at", null);

  if (error) return { error: error.message };
  // Already sent, or the row was not ours. Either way nothing happened,
  // and a refresh that looks like success is how a team ends up pressing
  // it again and again.
  if (!count) return { error: "Your team has already finished. Ask the admin if something needs changing." };

  revalidatePath("/judge");
  revalidatePath("/admin");
  return { ok: true };
}

/**
 * Fixing a house a judge has just added and mistyped.
 *
 * Allowed only while no team has marked it, and only while this team is
 * still out. Both rules live in the database (D81); this is the screen
 * asking politely.
 *
 * The moment any mark lands the house stops belonging to whoever typed
 * it first and starts belonging to every team, so from then on it is the
 * admin's to correct. One edit there reaches every judge's list and the
 * public page at once, because a result points at the house rather than
 * holding a copy of the name.
 */
export async function fixHouse(input: {
  id: string;
  name: string;
  houseNo: string;
  street: string;
}): Promise<{ ok: true } | { error: string }> {
  await requireJudgeTeamOrThrow();
  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  const name = input.name.trim();
  if (!name) return { error: "An owner's name is needed." };

  // RLS refuses a write by changing no rows rather than by raising, so
  // the count is the only honest way to know whether it happened.
  const { error, count } = await supabase
    .from("houses")
    .update(
      {
        owner_name: name,
        house_no: input.houseNo.trim() || null,
        street: input.street.trim() || null,
      },
      { count: "exact" },
    )
    .eq("id", input.id);

  if (error) {
    if (error.code === "23505") return { error: "Another house already has that door number." };
    return { error: error.message };
  }
  if (!count) {
    return { error: "A team has already marked this house, so only the admin can change it now." };
  }

  revalidatePath("/judge");
  revalidatePath(`/judge/${input.id}`);
  return { ok: true };
}
