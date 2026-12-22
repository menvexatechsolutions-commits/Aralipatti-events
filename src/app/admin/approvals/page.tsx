import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getCompetitions, getPeople } from "@/lib/db/competitions";
import { getPendingResults, getPublishedResults } from "@/lib/db/results";
import { ApprovalQueue } from "./ApprovalQueue";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") redirect("/login");

  const [pending, published, competitions, people] = await Promise.all([
    getPendingResults(),
    getPublishedResults(),
    getCompetitions(),
    getPeople(),
  ]);

  return (
    <ApprovalQueue
      pending={pending}
      published={published}
      competitions={competitions}
      people={people}
    />
  );
}
