import { notFound } from "next/navigation";
import {
  getPublicEvent,
  getPublicNames,
  getPublicProgramme,
  getPublicResults,
} from "@/lib/db/public";
import MarksScreen, { type MarkRow } from "./MarksScreen";

export const revalidate = 60;

/**
 * The full rangoli ranking.
 *
 * It used to be a table of what every judge team gave every house. That
 * is gone (D76): the average is the result, and who gave what is between
 * the teams and the admin.
 *
 * What is here instead is every house that was marked, in order, with
 * the average it was published with — the whole list rather than the
 * three names the card shows, with one line across it where the prizes
 * stop (D75). The results card links here, so the card stays short and
 * the evidence is one tap away.
 */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const event = await getPublicEvent();
  if (!event) notFound();

  const [{ competitions }, results, names] = await Promise.all([
    getPublicProgramme(event.id),
    getPublicResults(),
    getPublicNames(),
  ]);

  const comp = competitions.find((c) => c.id === id);
  if (!comp || comp.type !== "judged") notFound();

  const published = results
    .filter((r) => r.competition_id === id)
    .sort((a, b) => a.position - b.position);

  if (published.length === 0) notFound();

  const rows: MarkRow[] = published.map((r) => ({
    position: r.position,
    name: (r.house_id ? names.houses.get(r.house_id)?.en : null) ?? r.free_text_name ?? "",
    nameTa: (r.house_id ? names.houses.get(r.house_id)?.ta : null) ?? null,
    // The average travels on the result row, so it is the number the
    // village was shown, not one recomputed later from marks that may
    // since have been corrected. (D77)
    average: r.score,
  }));

  return (
    <MarksScreen
      nameTa={comp.name_ta}
      nameEn={comp.name_en}
      rows={rows}
      bigPlaces={comp.big_prize_places}
      prizePlaces={comp.max_prize_places}
      outOf={comp.mark_out_of ?? 100}
    />
  );
}
