import { supabaseAnon } from "@/lib/supabase/server";

/**
 * Everything the public pages read.
 *
 * Deliberately through `supabaseAnon` — the same client any visitor gets,
 * with no cookie and no service key. If a policy or a column grant were
 * wrong, these pages would break rather than quietly leak: the public page
 * is the one place where being wrong is permanent, because a screenshot of
 * a child's street address cannot be unpublished.
 */

export type PublicEvent = {
  id: string;
  name: string;
  year: number;
  start_date: string;
  end_date: string;
};

export type PublicCompetition = {
  id: string;
  category_id: string;
  name_ta: string;
  name_en: string;
  type: string;
  status: string;
  max_prize_places: number;
  /** Ten, fifty or a hundred, for the judged competition. (D106) */
  mark_out_of: number;
  big_prize_places: number;
  participation_gift: boolean;
  scheduled_at: string | null;
  venue: string | null;
};

export type PublicCategory = {
  id: string;
  name_ta: string;
  name_en: string;
  kind: string;
  age_min: number | null;
  age_max: number | null;
  gender: string | null;
};

export type PublicResult = {
  id: string;
  competition_id: string;
  position: number;
  free_text_name: string | null;
  free_text_father_name: string | null;
  participant_id: string | null;
  team_id: string | null;
  house_id: string | null;
  /** The average a judged place was published with. Null everywhere else:
      a running race has a first place, not a score. (D77) */
  score: number | null;
};

export async function getPublicEvent(): Promise<PublicEvent | null> {
  const supabase = supabaseAnon();
  if (!supabase) return null;
  const { data } = await supabase
    .from("events")
    .select("id, name, year, start_date, end_date")
    .eq("is_active", true)
    .maybeSingle();
  return (data as PublicEvent) ?? null;
}

export async function getPublicSettings(): Promise<Record<string, unknown>> {
  const supabase = supabaseAnon();
  if (!supabase) return {};
  const { data } = await supabase.from("settings").select("key, value");
  const out: Record<string, unknown> = {};
  for (const row of data ?? []) out[row.key as string] = row.value;
  return out;
}

export async function getPublicProgramme(eventId: string): Promise<{
  categories: PublicCategory[];
  competitions: PublicCompetition[];
}> {
  const supabase = supabaseAnon();
  if (!supabase) return { categories: [], competitions: [] };

  const [{ data: categories }, { data: competitions }] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name_ta, name_en, kind, age_min, age_max, gender")
      .eq("event_id", eventId),
    supabase
      .from("competitions")
      .select(
        "id, category_id, name_ta, name_en, type, status, max_prize_places, big_prize_places, mark_out_of, participation_gift, scheduled_at, venue",
      )
      .eq("event_id", eventId),
  ]);

  return {
    categories: (categories ?? []) as PublicCategory[],
    competitions: (competitions ?? []) as PublicCompetition[],
  };
}

/**
 * Approved winners only.
 *
 * The filter is here as well as in the policy on purpose. The policy is
 * what actually enforces it; this line is what a person reading the page
 * code can see.
 */
export async function getPublicResults(): Promise<PublicResult[]> {
  const supabase = supabaseAnon();
  if (!supabase) return [];
  const { data } = await supabase
    .from("results")
    .select(
      "id, competition_id, position, free_text_name, free_text_father_name, participant_id, team_id, house_id, score",
    )
    .eq("status", "published")
    .order("position");
  return (data ?? []) as PublicResult[];
}

/** Names behind registered entries — teams, houses and pre-registered players. */
export async function getPublicNames(): Promise<{
  participants: Map<string, { name: string; father: string | null }>;
  teams: Map<string, string>;
  /** Both spellings; which one a page shows is decided in the browser. (D109) */
  houses: Map<string, { en: string; ta: string | null }>;
}> {
  const supabase = supabaseAnon();
  const empty = { participants: new Map(), teams: new Map(), houses: new Map() };
  if (!supabase) return empty;

  const [{ data: people }, { data: teams }, { data: houses }] = await Promise.all([
    supabase.from("participants").select("id, name, father_name"),
    supabase.from("teams").select("id, name"),
    supabase.from("houses").select("id, owner_name, owner_name_ta"),  // owner name only (D13, D32, D109)
  ]);

  return {
    participants: new Map(
      (people ?? []).map((p) => [p.id as string, { name: p.name as string, father: p.father_name as string | null }]),
    ),
    teams: new Map((teams ?? []).map((t) => [t.id as string, t.name as string])),
    // Both spellings: which one the page shows depends on which
    // language the reader is in, and that is decided in the browser.
    houses: new Map(
      (houses ?? []).map((h) => [
        h.id as string,
        { en: h.owner_name as string, ta: (h.owner_name_ta as string | null) ?? null },
      ]),
    ),
  };
}

/*
 * getPublicRangoliMarks used to live here. It is gone, along with the
 * policy and the column grant it relied on.
 *
 * The public page showed a table of what every judge team gave every
 * house, and the grant underneath it was open to anyone with the project
 * URL, not only to someone reading the page. In a village where the
 * judges are the neighbours, "team B gave my house 45" is a quarrel that
 * outlasts the festival. The average is the result; who gave what is
 * between the teams and the admin. (D76)
 */
