import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { supabaseSSR } from "@/lib/supabase/server";
import { getKnownNames, getResultsFor } from "@/lib/db/results";
import { EnterWinners, type Entrant } from "./EnterWinners";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "organiser" && user.role !== "admin") redirect("/login");

  const { id } = await params;
  const supabase = await supabaseSSR();

  const { data: competition } = (await supabase
    ?.from("competitions")
    .select("id, name_ta, name_en, max_prize_places, big_prize_places, participation_gift, organiser_id, type")
    .eq("id", id)
    .maybeSingle()) ?? { data: null };

  if (!competition) notFound();

  // Theirs, or one they are standing in for. The database refuses their
  // writes either way if it is neither; this is so the screen does not
  // open on something they cannot use.
  if (user.role === "organiser" && competition.organiser_id !== user.id) {
    const { data: helping } = (await supabase
      ?.from("competition_helpers")
      .select("id")
      .eq("competition_id", id)
      .eq("profile_id", user.id)
      .maybeSingle()) ?? { data: null };

    if (!helping) redirect("/organiser");
  }

  const [results, names] = await Promise.all([getResultsFor(id), getKnownNames()]);

  // For cricket, volleyball, rope pulling and pot breaking the winner is
  // one of the entries registered beforehand, so the organiser picks from
  // the list rather than retyping a team name they might spell
  // differently from the way it was registered.
  const entrants: Entrant[] = [];

  if (competition.type === "team") {
    const { data } = (await supabase
      ?.from("teams")
      .select("id, name, captain_name")
      .eq("competition_id", id)
      .order("name")) ?? { data: [] };

    for (const t of data ?? []) {
      entrants.push({
        id: t.id as string,
        kind: "team",
        name: t.name as string,
        father: (t.captain_name as string | null) ?? null,
      });
    }
  } else if (competition.type === "registered_individual") {
    const { data } = (await supabase
      ?.from("registrations")
      .select("participants (id, name, father_name)")
      .eq("competition_id", id)
      .not("participant_id", "is", null)) ?? { data: [] };

    for (const r of data ?? []) {
      const p = r.participants as unknown as
        { id: string; name: string; father_name: string | null } | null;
      if (p) entrants.push({ id: p.id, kind: "participant", name: p.name, father: p.father_name });
    }
    entrants.sort((a, b) => a.name.localeCompare(b.name));
  }

  return (
    <EnterWinners
      competition={competition}
      results={results}
      knownNames={names}
      entrants={entrants}
    />
  );
}
