"use server";

import { revalidatePath } from "next/cache";
import { requireRoleOrThrow } from "@/lib/auth/guard";
import { supabaseSSR } from "@/lib/supabase/server";
import { getActiveEventId } from "@/lib/db/competitions";

type Fail = { error: string };

/**
 * Every action here writes through the signed-in person's own client, so
 * the "your own competition only" rule is enforced by the database rather
 * than by this file. A write the policies refuse changes nothing and
 * raises nothing, so each one checks the row count and says plainly that
 * the competition is not theirs.
 */
async function client() {
  await requireRoleOrThrow("admin", "organiser");
  return supabaseSSR();
}

const NOT_YOURS = "This competition is not assigned to you.";

export async function addTeam(input: {
  competitionId: string;
  name: string;
  captain: string;
  street: string;
}): Promise<{ id: string } | Fail> {
  const supabase = await client();
  if (!supabase) return { error: "unconfigured" };

  const name = input.name.trim();
  if (!name) return { error: "A name is needed." };

  const { data, error } = await supabase
    .from("teams")
    .insert({
      competition_id: input.competitionId,
      name,
      captain_name: input.captain.trim() || null,
      street: input.street.trim() || null,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") return { error: "A team of that name is already registered." };
    if (error.code === "42501") return { error: NOT_YOURS };
    return { error: error.message };
  }

  // A registered team is also a registration, so the winner-entry screen
  // and the counts see it without having to know about two tables.
  await supabase
    .from("registrations")
    .insert({ competition_id: input.competitionId, team_id: data.id });

  revalidatePath(`/register/${input.competitionId}`);
  return { id: data.id };
}

export async function removeTeam(teamId: string, competitionId: string): Promise<{ ok: true } | Fail> {
  const supabase = await client();
  if (!supabase) return { error: "unconfigured" };

  const { error, count } = await supabase
    .from("teams")
    .delete({ count: "exact" })
    .eq("id", teamId);

  if (error) return { error: error.message };
  if (!count) return { error: NOT_YOURS };

  revalidatePath(`/register/${competitionId}`);
  return { ok: true };
}

export async function addMember(
  teamId: string,
  name: string,
  competitionId: string,
): Promise<{ ok: true } | Fail> {
  const supabase = await client();
  if (!supabase) return { error: "unconfigured" };

  const plain = name.trim().replace(/\s+/g, " ");
  if (!plain) return { error: "A name is needed." };

  const { error } = await supabase.from("team_members").insert({ team_id: teamId, plain_name: plain });

  if (error) {
    // One player, one team. The second organiser to type the name finds
    // out now rather than during the match.
    if (error.code === "23505") {
      return { error: "This person is already in another team in this competition." };
    }
    if (error.code === "42501") return { error: NOT_YOURS };
    return { error: error.message };
  }

  revalidatePath(`/register/${competitionId}`);
  return { ok: true };
}

export async function removeMember(
  memberId: string,
  competitionId: string,
): Promise<{ ok: true } | Fail> {
  const supabase = await client();
  if (!supabase) return { error: "unconfigured" };

  const { error, count } = await supabase
    .from("team_members")
    .delete({ count: "exact" })
    .eq("id", memberId);

  if (error) return { error: error.message };
  if (!count) return { error: NOT_YOURS };

  revalidatePath(`/register/${competitionId}`);
  return { ok: true };
}

export async function addPlayer(input: {
  competitionId: string;
  name: string;
  father: string;
  age: string;
  gender: "boy" | "girl" | "";
}): Promise<{ ok: true } | Fail> {
  const supabase = await client();
  if (!supabase) return { error: "unconfigured" };

  const name = input.name.trim();
  if (!name) return { error: "A name is needed." };

  const eventId = await getActiveEventId();
  if (!eventId) return { error: "No active event." };

  const age = input.age.trim() ? Number(input.age) : null;
  if (age !== null && (!Number.isInteger(age) || age < 1 || age > 120)) {
    return { error: "That age does not look right." };
  }

  const { data, error } = await supabase
    .from("participants")
    .insert({
      event_id: eventId,
      name,
      father_name: input.father.trim() || null,
      age,
      gender: input.gender || null,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "42501") return { error: NOT_YOURS };
    return { error: error.message };
  }

  const { error: regError } = await supabase
    .from("registrations")
    .insert({ competition_id: input.competitionId, participant_id: data.id });

  if (regError) {
    // The person was created but could not be registered, which means the
    // competition is not this organiser's. Take the person back out rather
    // than leaving someone registered for nothing.
    await supabase.from("participants").delete().eq("id", data.id);
    return { error: regError.code === "42501" ? NOT_YOURS : regError.message };
  }

  revalidatePath(`/register/${input.competitionId}`);
  return { ok: true };
}

export async function removePlayer(
  registrationId: string,
  competitionId: string,
): Promise<{ ok: true } | Fail> {
  const supabase = await client();
  if (!supabase) return { error: "unconfigured" };

  const { error, count } = await supabase
    .from("registrations")
    .delete({ count: "exact" })
    .eq("id", registrationId);

  if (error) return { error: error.message };
  if (!count) return { error: NOT_YOURS };

  revalidatePath(`/register/${competitionId}`);
  return { ok: true };
}


/* ------------------------------------------------------------------
 * Stand-ins
 *
 * Only the competition's own organiser, or the admin, may name one — a
 * stand-in cannot name further stand-ins, or one hand-over would quietly
 * spread to people the organiser never agreed to. The database enforces
 * that; these functions only report it in words somebody can act on.
 * ------------------------------------------------------------------ */

export async function addStandin(
  competitionId: string,
  profileId: string,
): Promise<{ ok: true } | Fail> {
  const supabase = await client();
  if (!supabase) return { error: "unconfigured" };

  const { error } = await supabase
    .from("competition_helpers")
    .insert({ competition_id: competitionId, profile_id: profileId });

  if (error) {
    if (error.code === "23505") return { error: "They are already a stand-in here." };
    if (error.code === "42501") return { error: "Only the competition's own organiser can do this." };
    return { error: error.message };
  }

  revalidatePath(`/register/${competitionId}`);
  revalidatePath("/organiser");
  return { ok: true };
}

export async function removeStandin(
  id: string,
  competitionId: string,
): Promise<{ ok: true } | Fail> {
  const supabase = await client();
  if (!supabase) return { error: "unconfigured" };

  const { error, count } = await supabase
    .from("competition_helpers")
    .delete({ count: "exact" })
    .eq("id", id);

  if (error) return { error: error.message };
  if (!count) return { error: "Only the competition's own organiser can do this." };

  revalidatePath(`/register/${competitionId}`);
  revalidatePath("/organiser");
  return { ok: true };
}
