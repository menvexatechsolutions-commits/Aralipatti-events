import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { supabaseSSR } from "@/lib/supabase/server";
import { getKnownNames, getResultsFor } from "@/lib/db/results";
import { EnterWinners } from "./EnterWinners";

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
  if (user.role === "organiser" && competition.organiser_id !== user.id) redirect("/organiser");

  const [results, names] = await Promise.all([getResultsFor(id), getKnownNames()]);

  return <EnterWinners competition={competition} results={results} knownNames={names} />;
}
