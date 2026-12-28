import { supabaseSSR } from "@/lib/supabase/server";

export type CategoryRow = {
  id: string;
  name_ta: string;
  name_en: string;
  kind: "kids" | "men" | "women" | "open";
  age_min: number | null;
  age_max: number | null;
  gender: "boy" | "girl" | "mixed" | null;
};

export type CompetitionRow = {
  id: string;
  category_id: string;
  name_ta: string;
  name_en: string;
  type: "race" | "team" | "judged" | "registered_individual" | "chance";
  status: "planned" | "open" | "running" | "done";
  max_prize_places: number;
  /** What a judged competition is marked out of: 10, 50 or 100. (D106) */
  mark_out_of: number;
  big_prize_places: number;
  participation_gift: boolean;
  participation_gift_count: number;
  team_format: "knockout" | "league" | "single_match" | "none";
  organiser_id: string | null;
  venue: string | null;
  scheduled_at: string | null;
  rules_ta: string | null;
  rules_en: string | null;
};

export type PersonRow = {
  id: string;
  phone: string;
  full_name: string;
  role: "admin" | "organiser" | "judge";
  judge_team_id: string | null;
  is_active: boolean;
};

export async function getActiveEventId(): Promise<string | null> {
  const supabase = await supabaseSSR();
  if (!supabase) return null;
  const { data } = await supabase.from("events").select("id").eq("is_active", true).maybeSingle();
  return data?.id ?? null;
}

export async function getCategories(): Promise<CategoryRow[]> {
  const supabase = await supabaseSSR();
  if (!supabase) return [];
  const { data } = await supabase
    .from("categories")
    .select("id, name_ta, name_en, kind, age_min, age_max, gender")
    .order("kind")
    .order("age_min", { nullsFirst: true });
  return (data ?? []) as CategoryRow[];
}

export async function getCompetitions(): Promise<CompetitionRow[]> {
  const supabase = await supabaseSSR();
  if (!supabase) return [];
  const { data } = await supabase
    .from("competitions")
    .select("id, category_id, name_ta, name_en, type, status, max_prize_places, big_prize_places, mark_out_of, participation_gift, participation_gift_count, team_format, organiser_id, venue, scheduled_at, rules_ta, rules_en")
    .order("name_en");
  return (data ?? []) as CompetitionRow[];
}

export async function getCompetition(id: string): Promise<CompetitionRow | null> {
  const supabase = await supabaseSSR();
  if (!supabase) return null;
  const { data } = await supabase
    .from("competitions")
    .select("id, category_id, name_ta, name_en, type, status, max_prize_places, big_prize_places, mark_out_of, participation_gift, participation_gift_count, team_format, organiser_id, venue, scheduled_at, rules_ta, rules_en")
    .eq("id", id)
    .maybeSingle();
  return (data as CompetitionRow) ?? null;
}

export async function getPeople(): Promise<PersonRow[]> {
  const supabase = await supabaseSSR();
  if (!supabase) return [];
  const { data } = await supabase
    .from("profiles")
    .select("id, phone, full_name, role, judge_team_id, is_active")
    .order("role")
    .order("full_name");
  return (data ?? []) as PersonRow[];
}

export async function getJudgeTeams(): Promise<
  { id: string; name: string; submitted_at: string | null }[]
> {
  const supabase = await supabaseSSR();
  if (!supabase) return [];
  const { data } = await supabase.from("judge_teams").select("id, name, submitted_at").order("name");
  return data ?? [];
}

/** How many houses are on the list. Never assume a number — it is whatever was entered. */
export async function countHouses(): Promise<number> {
  const supabase = await supabaseSSR();
  if (!supabase) return 0;
  const { count } = await supabase.from("houses").select("*", { count: "exact", head: true });
  return count ?? 0;
}
