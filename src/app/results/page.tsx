import {
  getPublicEvent,
  getPublicNames,
  getPublicProgramme,
  getPublicResults,
} from "@/lib/db/public";
import ResultsScreen, { type CompetitionBlock } from "./ResultsScreen";

// A result approved thirty seconds ago should be on the page. The whole
// point of this page is that nobody has to ask around.
export const revalidate = 15;

export default async function ResultsPage() {
  const event = await getPublicEvent();
  if (!event) return <ResultsScreen blocks={[]} categories={[]} />;

  const [{ categories, competitions }, results, names] = await Promise.all([
    getPublicProgramme(event.id),
    getPublicResults(),
    getPublicNames(),
  ]);

  const byComp = new Map<string, typeof results>();
  for (const r of results) {
    if (!byComp.has(r.competition_id)) byComp.set(r.competition_id, []);
    byComp.get(r.competition_id)!.push(r);
  }

  const catById = new Map(categories.map((c) => [c.id, c]));

  const blocks: CompetitionBlock[] = competitions
    .filter((c) => byComp.has(c.id))
    .map((c) => {
      const cat = catById.get(c.category_id);
      const rows = (byComp.get(c.id) ?? []).sort((a, b) => a.position - b.position);

      return {
        id: c.id,
        nameTa: c.name_ta,
        nameEn: c.name_en,
        categoryId: c.category_id,
        categoryTa: cat?.name_ta ?? "",
        categoryEn: cat?.name_en ?? "",
        judged: c.type === "judged",
        bigPlaces: c.big_prize_places,
        // Rangoli publishes the whole ranking (D75), which can run to
        // forty houses. The card shows the prize places and links to the
        // rest, so the results page stays a page you can read.
        prizePlaces: c.max_prize_places,
        gift: c.participation_gift,
        winners: rows.map((r) => ({
          position: r.position,
          // A winner is a typed name, a registered player, a team or a
          // house, depending on the competition. The public sees a name
          // and a father's name and nothing else (D13).
          // The registered name wins over the snapshot typed at entry, so
          // a team that renames itself shows its new name on the public
          // page. The snapshot is the fallback, and is what survives if
          // the team or person is later removed.
          name:
            (r.participant_id ? names.participants.get(r.participant_id)?.name : null) ??
            (r.team_id ? names.teams.get(r.team_id) : null) ??
            (r.house_id ? names.houses.get(r.house_id)?.en : null) ??
            r.free_text_name ??
            "",
          // The same name spelt in Tamil, where somebody confirmed one.
          // The screen picks between them, because the language is a
          // thing the browser knows and the server does not. (D109)
          nameTa: (r.house_id ? names.houses.get(r.house_id)?.ta : null) ?? null,
          father:
            (r.participant_id ? names.participants.get(r.participant_id)?.father ?? null : null) ??
            r.free_text_father_name,
        })),
      };
    })
    .filter((b) => b.winners.length > 0);

  return (
    <ResultsScreen
      blocks={blocks}
      categories={categories.map((c) => ({ id: c.id, ta: c.name_ta, en: c.name_en }))}
    />
  );
}
