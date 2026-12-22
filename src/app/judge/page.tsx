import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { supabaseSSR } from "@/lib/supabase/server";
import { JudgeHouses } from "./JudgeHouses";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "judge") redirect(user.role === "admin" ? "/admin" : "/login");

  const supabase = await supabaseSSR();

  // The shared list: every house any team has added. Seeing that a house
  // exists gives nothing away — the marks are a separate table, and this
  // team can read only its own rows there.
  const { data: houses } = (await supabase
    ?.from("houses")
    .select("id, house_no, owner_name, street, status")
    .order("created_at", { ascending: false })) ?? { data: [] };

  const { data: myMarks } = (await supabase
    ?.from("rangoli_scores")
    .select("house_id, mark")) ?? { data: [] };

  const { data: teams } = (await supabase
    ?.from("judge_teams")
    .select("id, name, submitted_at")) ?? { data: [] };

  const me = (teams ?? []).find((t) => t.id === user.judgeTeamId) ?? null;

  return (
    <JudgeHouses
      teamName={me?.name ?? null}
      submittedAt={me?.submitted_at ?? null}
      houses={houses ?? []}
      myMarks={myMarks ?? []}
    />
  );
}
