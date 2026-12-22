import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { supabaseSSR } from "@/lib/supabase/server";
import { ScoreHouse } from "./ScoreHouse";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "judge") redirect(user.role === "admin" ? "/admin" : "/login");

  const { id } = await params;
  const supabase = await supabaseSSR();

  const { data: house } = (await supabase
    ?.from("houses")
    .select("id, house_no, owner_name, street, status")
    .eq("id", id)
    .maybeSingle()) ?? { data: null };

  if (!house) notFound();

  // Row-level security means this can only ever return this team's row.
  const { data: mine } = (await supabase
    ?.from("rangoli_scores")
    .select("mark")
    .eq("house_id", id)
    .maybeSingle()) ?? { data: null };

  const { data: team } = (await supabase
    ?.from("judge_teams")
    .select("submitted_at")
    .eq("id", user.judgeTeamId ?? "")
    .maybeSingle()) ?? { data: null };

  return (
    <ScoreHouse
      house={house}
      existing={mine?.mark ?? null}
      locked={Boolean(team?.submitted_at)}
    />
  );
}
