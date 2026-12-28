import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { supabaseSSR } from "@/lib/supabase/server";
import { getCategories } from "@/lib/db/competitions";
import { slotLabel } from "@/lib/invite";
import { OrganiserHome } from "./OrganiserHome";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "organiser" && user.role !== "admin") redirect("/login");

  // An admin on the ground is not standing in for one organiser, they are
  // covering for whoever is busy, so they get the whole list. (D96)
  const isAdmin = user.role === "admin";

  const supabase = await supabaseSSR();

  // Their own competitions, plus any they are standing in for. Row-level
  // security already limits what they can change, but the list is written
  // out anyway: a policy is the fence, not the instruction.
  const { data: helping } = isAdmin
    ? { data: [] }
    : (await supabase
        ?.from("competition_helpers")
        .select("competition_id")
        .eq("profile_id", user.id)) ?? { data: [] };

  const helpingIds = (helping ?? []).map((h) => h.competition_id as string);

  const COLUMNS =
    "id, category_id, name_ta, name_en, type, max_prize_places, big_prize_places, participation_gift, status, organiser_id, scheduled_at";

  const ownQuery = supabase?.from("competitions").select(COLUMNS).order("name_en");
  const { data: own } = (await (isAdmin ? ownQuery : ownQuery?.eq("organiser_id", user.id))) ?? {
    data: [],
  };

  const { data: stood } = helpingIds.length
    ? (await supabase?.from("competitions").select(COLUMNS).in("id", helpingIds)) ?? { data: [] }
    : { data: [] };

  // A competition can be both — an organiser could be named a stand-in on
  // their own game by the admin — so they are merged by id.
  const merged = new Map<string, NonNullable<typeof own>[number]>();
  for (const c of [...(own ?? []), ...(stood ?? [])]) merged.set(c.id as string, c);
  const competitions = [...merged.values()].sort((a, b) =>
    String(a.name_en).localeCompare(String(b.name_en)),
  );

  const ids = competitions.map((c) => c.id);
  const { data: results } = ids.length
    ? (await supabase
        ?.from("results")
        .select("competition_id, status, position, free_text_name")
        .in("competition_id", ids)
        .order("position")) ?? { data: [] }
    : { data: [] };

  const categories = await getCategories();

  // An organiser can walk a street with a judge team at nine and run
  // their own game at two. (D102)
  const { data: myTeamRow } = user.judgeTeamId
    ? (await supabase?.from("judge_teams").select("id, name").eq("id", user.judgeTeamId).maybeSingle()) ?? { data: null }
    : { data: null };

  return (
    <OrganiserHome
      everything={isAdmin}
      judgeTeam={myTeamRow ? { id: myTeamRow.id as string, name: myTeamRow.name as string } : null}
      name={user.name}
      competitions={(competitions ?? []).map((c) => ({
        ...c,
        // Formatted on the server, in village time, exactly as the public
        // programme is: an organiser away from home must read the hour the
        // game starts in Aralipatti. (D70)
        when: c.scheduled_at ? slotLabel(c.scheduled_at as string) : null,
      }))}
      categories={categories}
      results={results ?? []}
    />
  );
}
