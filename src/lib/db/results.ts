import { supabaseSSR } from "@/lib/supabase/server";

export type ResultRow = {
  id: string;
  competition_id: string;
  position: number;
  free_text_name: string | null;
  free_text_father_name: string | null;
  participant_id: string | null;
  team_id: string | null;
  house_id: string | null;
  status: "draft" | "pending_approval" | "published";
  recorded_by: string | null;
  recorded_at: string;
  approved_by: string | null;
  correction_reason: string | null;
};

export async function getResultsFor(competitionId: string): Promise<ResultRow[]> {
  const supabase = await supabaseSSR();
  if (!supabase) return [];
  const { data } = await supabase
    .from("results")
    .select("id, competition_id, position, free_text_name, free_text_father_name, participant_id, team_id, house_id, status, recorded_by, recorded_at, approved_by, correction_reason")
    .eq("competition_id", competitionId)
    .order("position");
  return (data ?? []) as ResultRow[];
}

/** Everything waiting for the admin, newest first. */
export async function getPendingResults(): Promise<ResultRow[]> {
  const supabase = await supabaseSSR();
  if (!supabase) return [];
  const { data } = await supabase
    .from("results")
    .select("id, competition_id, position, free_text_name, free_text_father_name, participant_id, team_id, house_id, status, recorded_by, recorded_at, approved_by, correction_reason")
    .eq("status", "pending_approval")
    .order("recorded_at", { ascending: false });
  return (data ?? []) as ResultRow[];
}

export async function getPublishedResults(): Promise<ResultRow[]> {
  const supabase = await supabaseSSR();
  if (!supabase) return [];
  const { data } = await supabase
    .from("results")
    .select("id, competition_id, position, free_text_name, free_text_father_name, participant_id, team_id, house_id, status, recorded_by, recorded_at, approved_by, correction_reason")
    .eq("status", "published")
    .order("position");
  return (data ?? []) as ResultRow[];
}

/**
 * Names already typed this event, for the autocomplete on the entry screen.
 *
 * Villages reuse names heavily, and an organiser typing "கவிதா" for the
 * fourth time that afternoon should not have to spell it again — and more
 * importantly, should not spell it differently, or the same child appears
 * twice in the winner list under two spellings.
 */
export async function getKnownNames(): Promise<{ name: string; father: string | null }[]> {
  const supabase = await supabaseSSR();
  if (!supabase) return [];
  const { data } = await supabase
    .from("results")
    .select("free_text_name, free_text_father_name")
    .not("free_text_name", "is", null)
    .limit(500);

  const seen = new Map<string, { name: string; father: string | null }>();
  for (const row of data ?? []) {
    const name = row.free_text_name as string;
    if (!seen.has(name)) seen.set(name, { name, father: row.free_text_father_name });
  }
  return [...seen.values()];
}
