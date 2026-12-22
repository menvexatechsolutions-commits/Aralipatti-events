import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getJudgeTeams, getPeople } from "@/lib/db/competitions";
import { PeopleScreen } from "./PeopleScreen";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") redirect("/login");

  const [people, teams] = await Promise.all([getPeople(), getJudgeTeams()]);
  return <PeopleScreen people={people} teams={teams} meId={user.id} />;
}
