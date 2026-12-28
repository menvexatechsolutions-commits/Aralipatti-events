import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getCompetitions, getPeople } from "@/lib/db/competitions";
import { getPendingResults, getPublishedResults } from "@/lib/db/results";
import { supabaseSSR } from "@/lib/supabase/server";
import { ApprovalQueue } from "./ApprovalQueue";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") redirect("/login");

  const supabase = await supabaseSSR();

  const [pending, published, competitions, people, names] = await Promise.all([
    getPendingResults(),
    getPublishedResults(),
    getCompetitions(),
    getPeople(),
    // A winner is a typed name, a registered player, a team or a house.
    // The queue showed only the typed one, so a rangoli row - which
    // points at a house - rendered as a bare number with nothing beside
    // it, and could not be told apart from the row above it.
    (async () => {
      if (!supabase) return {};
      const [{ data: houses }, { data: teams }, { data: participants }] = await Promise.all([
        supabase.from("houses").select("id, owner_name"),
        supabase.from("teams").select("id, name"),
        supabase.from("participants").select("id, full_name"),
      ]);
      const out: Record<string, string> = {};
      for (const h of houses ?? []) out[h.id as string] = h.owner_name as string;
      for (const t of teams ?? []) out[t.id as string] = t.name as string;
      for (const p of participants ?? []) out[p.id as string] = p.full_name as string;
      return out;
    })(),
  ]);

  return (
    <ApprovalQueue
      pending={pending}
      published={published}
      competitions={competitions}
      people={people}
      names={names}
    />
  );
}
