"use server";

import { revalidatePath } from "next/cache";
import { requireRoleOrThrow } from "@/lib/auth/guard";
import { supabaseSSR } from "@/lib/supabase/server";
import { getActiveEventId } from "@/lib/db/competitions";

/**
 * Send the top N houses to the approval queue.
 *
 * The number is the rangoli competition's own `max_prize_places`, so
 * raising it from three to fifty is a setting the admin changes, not a
 * number anybody has to re-type here. Nothing goes public: these land as
 * `pending_approval` like every other result (D12, D58).
 */
/**
 * Send the ranking to the public page.
 *
 * `upto` is how far down the list goes: null for all of it, or a place
 * number to stop at. The count is decided on the morning, once the
 * prizes have been counted out of the box, so it is asked for at the
 * press and not kept as a setting. (D105)
 */
export async function publishRangoli(
  upto?: number | null,
): Promise<{ ok: true; written: number; places: number } | { error: string }> {
  await requireRoleOrThrow("admin");

  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  const eventId = await getActiveEventId();
  if (!eventId) return { error: "No event is running." };

  const cut =
    upto === null || upto === undefined || !Number.isFinite(upto)
      ? null
      : Math.max(1, Math.trunc(upto));

  const { data, error } = await supabase.rpc("rangoli_publish", {
    p_event_id: eventId,
    p_upto: cut,
  });
  if (error) return { error: error.message };

  const row = Array.isArray(data) ? data[0] : data;

  revalidatePath("/admin/rangoli");
  revalidatePath("/admin/approvals");
  revalidatePath("/admin");

  return { ok: true, written: Number(row?.written ?? 0), places: Number(row?.places ?? 0) };
}


type Fail = { error: string };

/**
 * How many teams go out is decided on the morning, not three weeks
 * before, so the admin can add, rename and remove them here. (D67)
 *
 * Removing matters more than it looks: `rangoli_all_submitted` waits for
 * every team on the list, so one team that exists but never walks the
 * village holds the averages shut all day. The database refuses to
 * remove a team that has marked anything or has somebody signed in to
 * it, and says which, so the only thing that can go is a team that was
 * never used.
 */
export async function addJudgeTeam(name: string): Promise<{ ok: true } | Fail> {
  await requireRoleOrThrow("admin");
  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  const clean = name.trim();
  if (!clean) return { error: "A name is needed." };

  const eventId = await getActiveEventId();
  if (!eventId) return { error: "No event is running." };

  const { error } = await supabase.from("judge_teams").insert({ event_id: eventId, name: clean });
  if (error) {
    if (error.code === "23505") return { error: "There is already a team with that name." };
    return { error: error.message };
  }

  revalidatePath("/admin/rangoli");
  revalidatePath("/admin");
  return { ok: true };
}

export async function renameJudgeTeam(id: string, name: string): Promise<{ ok: true } | Fail> {
  await requireRoleOrThrow("admin");
  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  const clean = name.trim();
  if (!clean) return { error: "A name is needed." };

  const { error, count } = await supabase
    .from("judge_teams").update({ name: clean }, { count: "exact" }).eq("id", id);

  if (error) {
    if (error.code === "23505") return { error: "There is already a team with that name." };
    return { error: error.message };
  }
  if (!count) return { error: "Nothing changed." };

  revalidatePath("/admin/rangoli");
  return { ok: true };
}

export async function removeJudgeTeam(id: string): Promise<{ ok: true } | Fail> {
  await requireRoleOrThrow("admin");
  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  const { error, count } = await supabase
    .from("judge_teams").delete({ count: "exact" }).eq("id", id);

  // The guard raises with a sentence written for the person reading it,
  // so it is passed straight through rather than translated into
  // something vaguer.
  if (error) return { error: error.message };
  if (!count) return { error: "Nothing was removed." };

  revalidatePath("/admin/rangoli");
  revalidatePath("/admin");
  return { ok: true };
}


/**
 * Reopens a judge team that pressed finish-and-send too early.
 *
 * There was no undo at all before this. A judge who pressed it at ten in
 * the morning with three streets left was finished for the day, and
 * nothing on any screen could clear the flag (D74).
 *
 * The database refuses once the result is published, and writes the
 * reopen to the audit log with the admin's name on it, so this is never
 * a quiet thing.
 */
export async function reopenTeam(
  teamId: string,
  reason: string,
): Promise<{ ok: true; wasOpen: boolean } | { error: string }> {
  await requireRoleOrThrow("admin");

  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  const note = reason.trim();
  if (!note) return { error: "Say why the team is being reopened." };

  const { data, error } = await supabase.rpc("rangoli_reopen", {
    p_team_id: teamId,
    p_reason: note,
  });

  if (error) return { error: error.message };

  revalidatePath("/admin/rangoli");
  revalidatePath("/judge");
  return { ok: true, wasOpen: data === false };
}


/**
 * Settling a tie. Three answers, and the admin picks on the morning
 * rather than being handed one (D84).
 *
 * `order` is the house ids in the order they should be read out. An
 * empty list puts them back level with each other.
 */
export async function setTiebreak(
  order: string[],
): Promise<{ ok: true } | { error: string }> {
  await requireRoleOrThrow("admin");
  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  const { error } = await supabase.rpc(
    order.length ? "rangoli_set_tiebreak" : "rangoli_clear_tiebreak",
    { p_houses: order },
  );
  if (error) return { error: error.message };

  revalidatePath("/admin/rangoli");
  return { ok: true };
}

/** Puts a group of level houses back to sharing their place. */
export async function clearTiebreak(
  houses: string[],
): Promise<{ ok: true } | { error: string }> {
  await requireRoleOrThrow("admin");
  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  const { error } = await supabase.rpc("rangoli_clear_tiebreak", { p_houses: houses });
  if (error) return { error: error.message };

  revalidatePath("/admin/rangoli");
  return { ok: true };
}

/**
 * Which way the numbers run when a place is shared: 1,1,3 or 1,1,2.
 *
 * One choice for the whole list, because 1,1,3 in one place and 1,1,2 in
 * another is not a list anybody can read.
 */
export async function setTieNumbering(
  mode: "skip" | "dense",
): Promise<{ ok: true } | { error: string }> {
  await requireRoleOrThrow("admin");
  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  const { error } = await supabase.rpc("rangoli_set_tie_numbering", { p_mode: mode });
  if (error) return { error: error.message };

  revalidatePath("/admin/rangoli");
  return { ok: true };
}


/**
 * Putting one mark right.
 *
 * A judge team cannot change a mark it has given (D108), so a mis-tap
 * at a gate comes to the admin as a phone call. This is that call:
 * which team, which house, what it should be, and why.
 *
 * It goes through a function rather than the table on purpose. The
 * admin is told what the old mark was, and nothing about any other
 * team's marks on that house - correcting one figure is not a reason
 * to open the whole sheet before the teams have finished.
 */
export async function fixMark(
  houseId: string,
  teamId: string,
  mark: number,
  reason: string,
): Promise<{ ok: true; was: number; now: number; house: string; team: string } | Fail> {
  await requireRoleOrThrow("admin");

  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  if (!houseId || !teamId) return { error: "Pick a team and a house." };
  if (!Number.isInteger(mark) || mark < 0) return { error: "A mark is a whole number." };
  if (!reason.trim()) return { error: "Say why it is being changed. It goes in the record." };

  const { data, error } = await supabase.rpc("rangoli_fix_mark", {
    p_house: houseId,
    p_team: teamId,
    p_mark: mark,
    p_reason: reason.trim(),
  });

  if (error) return { error: error.message };

  const row = Array.isArray(data) ? data[0] : data;

  revalidatePath("/admin/rangoli");

  return {
    ok: true,
    was: Number(row?.old_mark ?? 0),
    now: Number(row?.new_mark ?? mark),
    house: String(row?.house ?? ""),
    team: String(row?.team ?? ""),
  };
}


/** The houses one team has marked, so the admin picks instead of typing. */
export async function housesMarkedBy(
  teamId: string,
): Promise<{ ok: true; houses: { house_id: string; house_no: string | null; owner_name: string; street: string | null }[] } | Fail> {
  await requireRoleOrThrow("admin");

  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  const { data, error } = await supabase.rpc("rangoli_team_houses", { p_team: teamId });
  if (error) return { error: error.message };

  return { ok: true, houses: (data ?? []) as { house_id: string; house_no: string | null; owner_name: string; street: string | null }[] };
}
