import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getCategories, getCompetitions, getPeople } from "@/lib/db/competitions";
import { CompetitionList } from "./CompetitionList";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") redirect("/login");

  const [competitions, categories, people] = await Promise.all([
    getCompetitions(),
    getCategories(),
    getPeople(),
  ]);

  return (
    <CompetitionList
      competitions={competitions}
      categories={categories}
      organisers={people.filter((p) => (p.role === "organiser" || p.role === "admin") && p.is_active)}
    />
  );
}
