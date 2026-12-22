import { supabaseSSR } from "@/lib/supabase/server";

export type ExportRow = {
  category: string;
  competition: string;
  position: number;
  name: string;
  father: string | null;
  /**
   * The team this person played for, when the winner was a team.
   *
   * A team wins cricket, but eleven people take a gift home. One line
   * saying "Thendral XI — 1st" is a list nobody can hand prizes from, so
   * a team result becomes one line per registered player, each carrying
   * the team name. (D56)
   */
  team: string | null;
  big: boolean;
  gift: boolean;
};

/**
 * Every approved winner, ready to read out while handing over prizes.
 *
 * Approved only. A draft read out at the prize-giving is worse than no
 * list, because the name has been said aloud and cannot be taken back.
 */
export async function getPrizeList(lang: "ta" | "en"): Promise<ExportRow[]> {
  const supabase = await supabaseSSR();
  if (!supabase) return [];

  const [{ data: results }, { data: competitions }, { data: categories },
         { data: participants }, { data: teams }, { data: members },
         { data: houses }] = await Promise.all([
    supabase
      .from("results")
      .select("competition_id, position, free_text_name, free_text_father_name, participant_id, team_id, house_id")
      .eq("status", "published")
      .order("position"),
    supabase.from("competitions").select("id, category_id, name_ta, name_en, big_prize_places, participation_gift"),
    supabase.from("categories").select("id, name_ta, name_en"),
    supabase.from("participants").select("id, name, father_name"),
    supabase.from("teams").select("id, name"),
    supabase.from("team_members").select("team_id, plain_name, participant_id"),
    supabase.from("houses").select("id, owner_name"),
  ]);

  const compById = new Map((competitions ?? []).map((c) => [c.id as string, c]));
  const catById = new Map((categories ?? []).map((c) => [c.id as string, c]));
  const personById = new Map((participants ?? []).map((p) => [p.id as string, p]));
  const teamById = new Map((teams ?? []).map((t) => [t.id as string, t]));

  // Squad per team, in the order they were registered.
  const squadByTeam = new Map<string, string[]>();
  for (const m of members ?? []) {
    const named =
      (m.plain_name as string | null) ??
      (m.participant_id ? (personById.get(m.participant_id as string)?.name as string) : null);
    if (!named) continue;
    const list = squadByTeam.get(m.team_id as string) ?? [];
    list.push(named);
    squadByTeam.set(m.team_id as string, list);
  }
  const houseById = new Map((houses ?? []).map((h) => [h.id as string, h]));

  const pick = (ta: unknown, en: unknown) => String((lang === "en" ? en : ta) ?? "");

  const rows: ExportRow[] = [];

  for (const r of results ?? []) {
    const comp = compById.get(r.competition_id as string);
    if (!comp) continue;
    const cat = catById.get(comp.category_id as string);

    const person = r.participant_id ? personById.get(r.participant_id as string) : null;
    const team = r.team_id ? teamById.get(r.team_id as string) : null;
    const house = r.house_id ? houseById.get(r.house_id as string) : null;

    const common = {
      category: cat ? pick(cat.name_ta, cat.name_en) : "",
      competition: pick(comp.name_ta, comp.name_en),
      position: r.position as number,
      big: (r.position as number) <= (comp.big_prize_places as number),
      gift: comp.participation_gift as boolean,
    };

    if (team) {
      const squad = squadByTeam.get(team.id as string) ?? [];
      // No squad was registered — print the team on one line rather than
      // nothing, and let whoever is handing out gifts write the names in.
      if (squad.length === 0) {
        rows.push({ ...common, name: team.name as string, father: null, team: null });
      } else {
        for (const playerName of squad) {
          rows.push({
            ...common,
            name: playerName,
            father: null,
            team: team.name as string,
          });
        }
      }
      continue;
    }

    rows.push({
      ...common,
      name:
        (person?.name as string) ??
        (house?.owner_name as string) ??
        (r.free_text_name as string) ??
        "",
      father:
        (person?.father_name as string | null) ??
        (r.free_text_father_name as string | null) ??
        null,
      team: null,
    });
  }

  rows.sort(
    (a, b) =>
      a.category.localeCompare(b.category) ||
      a.competition.localeCompare(b.competition) ||
      a.position - b.position ||
      a.name.localeCompare(b.name),
  );

  return rows;
}
