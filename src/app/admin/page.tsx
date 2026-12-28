import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getCompetitions, getPeople, countHouses } from "@/lib/db/competitions";
import { getPendingResults } from "@/lib/db/results";
import { getJudgeTeams } from "@/lib/db/competitions";
import { getDonationTotal } from "@/lib/db/donations";
import { getPublicEvent } from "@/lib/db/public";
import { eventDates } from "@/lib/invite";
import { supabaseSSR } from "@/lib/supabase/server";
import { AdminDashboard } from "./AdminDashboard";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/login");

  const supabase = await supabaseSSR();

  const [competitions, people, houses, pending, teams, donations, requests, event] = await Promise.all([
    getCompetitions(),
    getPeople(),
    countHouses(),
    getPendingResults(),
    getJudgeTeams(),
    getDonationTotal(),
    // People waiting to be let in. On the tile so it is seen without
    // being looked for: a request nobody notices is a volunteer turned
    // away. (D79)
    supabase
      ? supabase
          .from("access_requests")
          .select("id", { count: "exact", head: true })
          .eq("status", "pending")
      : Promise.resolve({ count: 0 }),
    getPublicEvent(),
  ]);

  // One competition can have several rows waiting; what the admin cares
  // about is how many competitions are waiting, not how many names.
  const waiting = new Set(pending.map((r) => r.competition_id)).size;

  // How long is left. Counted in whole days from today to the first
  // morning, so the header reads "in 18 days" rather than a date the
  // admin then has to work out from.
  // The team this admin walks with, if they put themselves on one. (D102)
  const { data: myTeamRow } = user.judgeTeamId
    ? (await supabase?.from("judge_teams").select("id, name").eq("id", user.judgeTeamId).maybeSingle()) ?? { data: null }
    : { data: null };
  const myTeam = myTeamRow ? { id: myTeamRow.id as string, name: myTeamRow.name as string } : null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = event ? new Date(`${event.start_date}T00:00:00`) : null;
  const daysLeft = start
    ? Math.max(0, Math.round((start.getTime() - today.getTime()) / 86_400_000))
    : 0;

  return (
    <AdminDashboard
      name={user.name}
      judgeTeam={myTeam}
      event={{
        name: event?.name ?? "",
        dates: {
          ta: event ? eventDates(event.start_date, event.end_date, "ta") : "",
          en: event ? eventDates(event.start_date, event.end_date, "en") : "",
        },
        daysLeft,
      }}
      counts={{
        competitions: competitions.length,
        unassigned: competitions.filter((c) => !c.organiser_id).length,
        people: people.length,
        houses,                       // whatever has been entered, never a fixed number
        teamsDone: teams.filter((tm) => tm.submitted_at).length,
        teamsAll: teams.length,
        waiting,
        donors: donations.count,
        donorTotal: donations.total,
        requests: requests.count ?? 0,
      }}
    />
  );
}
