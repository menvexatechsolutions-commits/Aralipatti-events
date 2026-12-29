import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { supabaseSSR } from "@/lib/supabase/server";
import { ScoreHouse } from "./ScoreHouse";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  // Whoever is on a team, whatever else they are. (D102)
  if (!user.judgeTeamId) redirect(user.role === "admin" ? "/admin" : "/organiser");

  const { id } = await params;
  const supabase = await supabaseSSR();

  const { data: house } = (await supabase
    ?.from("houses")
    .select("id, event_id, house_no, owner_name, owner_name_ta, street, status")
    .eq("id", id)
    .maybeSingle()) ?? { data: null };

  if (!house) notFound();

  // Row-level security means this can only ever return this team's row.
  const { data: mine } = (await supabase
    ?.from("rangoli_scores")
    .select("mark")
    .eq("house_id", id)
    .maybeSingle()) ?? { data: null };

  // Has anybody been here yet? A judge may correct a house only while
  // the answer is no (D81). Counted through the admin-free window
  // function so a judge is never shown another team's mark.
  const { data: been } = (await supabase
    ?.rpc("rangoli_coverage", { p_event_id: house.event_id })) ?? { data: [] };
  const markedByAnyone = ((been ?? []) as { house_id: string }[]).some(
    (c) => c.house_id === id,
  );

  const { data: team } = (await supabase
    ?.from("judge_teams")
    .select("submitted_at")
    .eq("id", user.judgeTeamId ?? "")
    .maybeSingle()) ?? { data: null };

  // Out of ten, fifty or a hundred - the admin's choice when the
  // competition was made, the same for every team. (D106)
  const { data: comp } = (await supabase
    ?.from("competitions")
    .select("mark_out_of")
    .eq("event_id", house.event_id)
    .eq("type", "judged")
    .limit(1)
    .maybeSingle()) ?? { data: null };

  return (
    <ScoreHouse
      house={house}
      existing={mine?.mark ?? null}
      locked={Boolean(team?.submitted_at)}
      fixable={!markedByAnyone && !team?.submitted_at}
      outOf={Number(comp?.mark_out_of ?? 100)}
    />
  );
}
