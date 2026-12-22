import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getCompetitions, getPeople, countHouses } from "@/lib/db/competitions";
import { getPendingResults } from "@/lib/db/results";
import { getJudgeTeams } from "@/lib/db/competitions";
import { getDonationTotal } from "@/lib/db/donations";
import { AdminDashboard } from "./AdminDashboard";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/login");

  const [competitions, people, houses, pending, teams, donations] = await Promise.all([
    getCompetitions(),
    getPeople(),
    countHouses(),
    getPendingResults(),
    getJudgeTeams(),
    getDonationTotal(),
  ]);

  // One competition can have several rows waiting; what the admin cares
  // about is how many competitions are waiting, not how many names.
  const waiting = new Set(pending.map((r) => r.competition_id)).size;

  return (
    <AdminDashboard
      name={user.name}
      counts={{
        competitions: competitions.length,
        unassigned: competitions.filter((c) => !c.organiser_id).length,
        people: people.length,
        houses,                       // whatever has been entered, never a fixed number
        teamsDone: teams.filter((tm) => tm.submitted_at).length,
        waiting,
        donors: donations.count,
      }}
    />
  );
}
