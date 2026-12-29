import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { supabaseSSR } from "@/lib/supabase/server";
import { getActiveEventId } from "@/lib/db/competitions";
import { JudgeHouses } from "./JudgeHouses";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  // Whoever is on a team, whatever else they are. (D102)
  if (!user.judgeTeamId) redirect(user.role === "admin" ? "/admin" : "/organiser");

  const supabase = await supabaseSSR();

  // The shared list: every house any team has added, whoever added it.
  // A house Team B found on a street Team A has not reached yet shows up
  // on Team A's list straight away, unmarked, which is the whole point —
  // both teams judge the same house instead of each building a list for
  // somebody to match up afterwards. Seeing that a house exists gives
  // nothing away: the marks are a separate table, and this team can read
  // only its own rows there. (D29, proved in 013_shared_house_list_test)
  //
  // All at once. Sequentially these were five round trips for one
  // screen, which on a village phone is a screen that feels broken.
  const eventId = await getActiveEventId();

  const [{ data: houses }, { data: myMarks }, { data: teams }, { data: coverage },
         { data: allTeams }, { data: comp }] = await Promise.all([
    supabase
      ?.from("houses")
      .select("id, house_no, owner_name, owner_name_ta, street, status")
      // Scoped to the event that is running. It was not, which was
      // harmless only while one event had ever existed - and the plan
      // for 2028 is to start from 2027's list, at which point an
      // unscoped query would show judges every house of both years.
      .eq("event_id", eventId ?? "")
      .order("created_at", { ascending: true }) ?? { data: [] },
    supabase?.from("rangoli_scores").select("house_id, mark") ?? { data: [] },
    supabase?.from("judge_teams").select("id, name, submitted_at") ?? { data: [] },
    // Which teams have been to which house. Ids only: D63 is a window
    // through the marks policy that carries no mark.
    eventId
      ? supabase?.rpc("rangoli_coverage", { p_event_id: eventId }) ?? { data: [] }
      : { data: [] },
    // Every team's name. The `judge_teams` query above returns one row —
    // a judge may read only their own, because that row carries
    // `submitted_at`. The tick boxes need the other teams' names, so
    // they come through a window that carries nothing else. (D66)
    eventId
      ? supabase?.rpc("rangoli_teams", { p_event_id: eventId }) ?? { data: [] }
      : { data: [] },
    // Out of ten, fifty or a hundred. (D106)
    supabase
      ?.from("competitions")
      .select("mark_out_of")
      .eq("event_id", eventId ?? "")
      .eq("type", "judged")
      .limit(1)
      .maybeSingle() ?? { data: null },
  ]);

  const me = (teams ?? []).find((t) => t.id === user.judgeTeamId) ?? null;

  return (
    <JudgeHouses
      name={user.name}
      teamName={me?.name ?? null}
      submittedAt={me?.submitted_at ?? null}
      houses={houses ?? []}
      myMarks={myMarks ?? []}
      teams={(allTeams ?? []) as { id: string; name: string }[]}
      myTeamId={user.judgeTeamId}
      coverage={(coverage ?? []) as { house_id: string; judge_team_id: string }[]}
      outOf={Number((comp as { mark_out_of?: number } | null)?.mark_out_of ?? 100)}
    />
  );
}
