import { redirect, notFound } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { supabaseSSR } from "@/lib/supabase/server";
import { getActiveEventId, getCategories, getCompetition, getPeople } from "@/lib/db/competitions";
import { CompetitionForm } from "../CompetitionForm";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") redirect("/login");

  const { id } = await params;
  const isNew = id === "new";

  const [categories, people, competition] = await Promise.all([
    getCategories(),
    getPeople(),
    isNew ? Promise.resolve(null) : getCompetition(id),
  ]);

  if (!isNew && !competition) notFound();

  // What would go with it. Said on the confirmation rather than found out
  // afterwards: the foreign keys cascade, so removing a cricket match
  // takes its registered teams and their players with it. (D103)
  const supabase = await supabaseSSR();
  const [{ count: teams }, { count: players }, { count: winners }] =
    isNew || !supabase
      ? [{ count: 0 }, { count: 0 }, { count: 0 }]
      : await Promise.all([
          supabase.from("teams").select("id", { count: "exact", head: true }).eq("competition_id", id),
          supabase
            .from("registrations")
            .select("id", { count: "exact", head: true })
            .eq("competition_id", id)
            .not("participant_id", "is", null),
          supabase.from("results").select("id", { count: "exact", head: true }).eq("competition_id", id),
        ]);

  // Marks already given, for a judged competition. Once there is one,
  // the scale is settled: the database refuses to move it, and the form
  // should not offer what will be refused. (D106)
  // Counted through a function, not the table: an admin may not read a
  // mark until every team has finished, so a plain count comes back as
  // zero during the morning - exactly when the lock matters. The
  // function returns a number and nothing else.
  const eventId = await getActiveEventId();
  const { data: marks } =
    isNew || !supabase || competition?.type !== "judged" || !eventId
      ? { data: 0 }
      : await supabase.rpc("rangoli_marks_given", { p_event_id: eventId });

  return (
    <CompetitionForm
      attached={{ teams: teams ?? 0, players: players ?? 0, winners: winners ?? 0, marks: Number(marks ?? 0) }}
      competition={competition}
      categories={categories}
      organisers={people.filter((p) => (p.role === "organiser" || p.role === "admin") && p.is_active)}
    />
  );
}
