import { notFound } from "next/navigation";
import {
  getPublicEvent,
  getPublicNames,
  getPublicProgramme,
  getPublicRangoliMarks,
  getPublicResults,
} from "@/lib/db/public";
import MarksScreen, { type MarkRow } from "./MarksScreen";

export const revalidate = 60;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const event = await getPublicEvent();
  if (!event) notFound();

  const [{ competitions }, results, names, { teams, marks }] = await Promise.all([
    getPublicProgramme(event.id),
    getPublicResults(),
    getPublicNames(),
    getPublicRangoliMarks(),
  ]);

  const comp = competitions.find((c) => c.id === id);
  if (!comp || comp.type !== "judged") notFound();

  const published = results
    .filter((r) => r.competition_id === id)
    .sort((a, b) => a.position - b.position);

  // The marks are readable only once every team has submitted and the
  // admin has published the result — the database decides that, not this
  // page. An empty list means "not yet", so the table simply does not
  // appear and the published places still do.
  const byHouse = new Map<string, Map<string, number>>();
  for (const m of marks) {
    if (!byHouse.has(m.house_id)) byHouse.set(m.house_id, new Map());
    byHouse.get(m.house_id)!.set(m.judge_team_id, m.mark);
  }

  const rows: MarkRow[] = published.map((r) => {
    const given = r.house_id ? byHouse.get(r.house_id) : undefined;
    const perTeam = teams.map((tm) => given?.get(tm.id) ?? null);
    const got = perTeam.filter((m): m is number => m !== null);
    return {
      position: r.position,
      name:
        (r.house_id ? names.houses.get(r.house_id) : null) ?? r.free_text_name ?? "",
      marks: perTeam,
      average: got.length ? Math.round((got.reduce((a, b) => a + b, 0) / got.length) * 100) / 100 : null,
      counted: got.length,
    };
  });

  return (
    <MarksScreen
      nameTa={comp.name_ta}
      nameEn={comp.name_en}
      teams={teams.map((tm) => tm.name)}
      rows={rows}
      bigPlaces={comp.big_prize_places}
      showMarks={marks.length > 0}
    />
  );
}
