import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getCompetitions, getPeople, countHouses } from "@/lib/db/competitions";
import { AdminDashboard } from "./AdminDashboard";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/login");

  const [competitions, people, houses] = await Promise.all([
    getCompetitions(),
    getPeople(),
    countHouses(),
  ]);

  return (
    <AdminDashboard
      name={user.name}
      counts={{
        competitions: competitions.length,
        unassigned: competitions.filter((c) => !c.organiser_id).length,
        people: people.length,
        houses,                       // whatever has been entered, never a fixed number
      }}
    />
  );
}
