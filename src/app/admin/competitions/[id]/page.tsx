import { redirect, notFound } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { supabaseSSR } from "@/lib/supabase/server";
import { getCategories, getCompetition, getPeople } from "@/lib/db/competitions";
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

  return (
    <CompetitionForm
      attached={{ teams: teams ?? 0, players: players ?? 0, winners: winners ?? 0 }}
      competition={competition}
      categories={categories}
      organisers={people.filter((p) => (p.role === "organiser" || p.role === "admin") && p.is_active)}
    />
  );
}
