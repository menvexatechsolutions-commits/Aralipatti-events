import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { supabaseSSR } from "@/lib/supabase/server";
import { getPublicSettings } from "@/lib/db/public";
import { str } from "@/lib/invite";
import { AccountView } from "./AccountView";

export const dynamic = "force-dynamic";

/**
 * The shared profile page, reachable from every role's home.
 *
 * Name and role come from `app_metadata`, which only the service role can
 * write. `user_metadata` would have been easier and would also have let any
 * signed-in judge make themselves an admin with one line in the console.
 *
 * It carries two things the old screen did not: the one fact each role
 * actually wants to check about itself, and a way to change your own PIN
 * without ringing the admin on the morning they have least time. (D90)
 */
export default async function AccountPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const supabase = await supabaseSSR();

  const [team, mine, settings] = await Promise.all([
    // A judge's team, by name. "Which team am I?" is the question a judge
    // asks before they start, and nothing answered it.
    user.role === "judge" && user.judgeTeamId && supabase
      ? supabase.from("judge_teams").select("name").eq("id", user.judgeTeamId).maybeSingle()
      : Promise.resolve({ data: null }),

    user.role === "organiser" && supabase
      ? supabase
          .from("competitions")
          .select("id", { count: "exact", head: true })
          .eq("organiser_id", user.id)
      : Promise.resolve({ count: null }),

    getPublicSettings(),
  ]);

  return (
    <AccountView
      name={user.name}
      phone={user.phone}
      role={user.role}
      team={(team.data as { name?: string } | null)?.name ?? null}
      myCompetitions={
        user.role === "organiser" ? ((mine as { count?: number | null }).count ?? 0) : null
      }
      // The committee's public number, the same one the invitation shows.
      // A volunteer stuck at 7am should not have to go and find it.
      contact={str(settings.invite_contact) || null}
    />
  );
}
