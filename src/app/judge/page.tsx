import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { supabaseSSR } from "@/lib/supabase/server";
import { getActiveEventId } from "@/lib/db/competitions";
import { JudgeHouses } from "./JudgeHouses";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "judge") redirect(user.role === "admin" ? "/admin" : "/login");

  const supabase = await supabaseSSR();

  // The shared list: every house any team has added, whoever added it.
  // A house Team B found on a street Team A has not reached yet shows up
  // on Team A's list straight away, unmarked, which is the whole point —
  // both teams judge the same house instead of each building a list for
  // somebody to match up afterwards. Seeing that a house exists gives
  // nothing away: the marks are a separate table, and this team can read
  // only its own rows there. (D29, proved in 013_shared_house_list_test)
  //
  // All three at once. Sequentially they were three round trips to the
  // database for one screen.
  const eventId = await getActiveEventId();

  const [{ data: houses }, { data: myMarks }, { data: teams }, { data: coverage }] = await Promise.all([
    supabase
      ?.from("houses")
      .select("id, house_no, owner_name, street, status")
      .order("created_at", { ascending: false }) ?? { data: [] },
    supabase?.from("rangoli_scores").select("house_id, mark") ?? { data: [] },
    supabase?.from("judge_teams").select("id, name, submitted_at") ?? { data: [] },
    // Which teams have been to which house. Ids only: D63 is a window
    // through the marks policy that carries no mark.
    eventId
      ? supabase?.rpc("rangoli_coverage", { p_event_id: eventId }) ?? { data: [] }
      : { data: [] },
  ]);

  const me = (teams ?? []).find((t) => t.id === user.judgeTeamId) ?? null;

  return (
    <JudgeHouses
      teamName={me?.name ?? null}
      submittedAt={me?.submitted_at ?? null}
      houses={houses ?? []}
      myMarks={myMarks ?? []}
      teams={(teams ?? []).map((tm) => ({ id: tm.id as string, name: tm.name as string }))}
      myTeamId={user.judgeTeamId}
      coverage={(coverage ?? []) as { house_id: string; judge_team_id: string }[]}
    />
  );
}
