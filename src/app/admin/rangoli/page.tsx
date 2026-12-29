import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { supabaseSSR } from "@/lib/supabase/server";
import { getActiveEventId } from "@/lib/db/competitions";
import RangoliScreen from "./RangoliScreen";

export const dynamic = "force-dynamic";

export type TeamProgress = {
  team_id: string;
  team_name: string;
  marked: number;
  submitted_at: string | null;
};

export type TeamUsage = {
  id: string;
  name: string;
  marks: number;
  members: string | null;
  submitted_at: string | null;
  removable: boolean;
};

/** One team's mark for one house. The admin's own view: who gave what,
    which is the thing you want to see before reading a name out loud and
    the thing the village must never see (D76). */
export type BreakdownRow = {
  house_id: string;
  house_no: string | null;
  owner_name: string;
  place: number;
  average: number;
  team_id: string;
  team_name: string;
  mark: number | null;
};

/** A house level with at least one other on the same average (D84). */
export type TiedHouse = {
  place: number;
  house_id: string;
  house_no: string | null;
  owner_name: string;
  average: number;
  tiebreak: number | null;
};

/** A judge, and the team they walk with today. */
export type JudgeRow = {
  id: string;
  full_name: string;
  phone: string;
  role: string;
  judge_team_id: string | null;
  is_active: boolean;
};

export type Standing = {
  house_id: string;
  house_no: string | null;
  owner_name: string;
  average: number;
  teams_counted: number;
  place: number;
};

export default async function RangoliPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/");

  const supabase = await supabaseSSR();
  const eventId = await getActiveEventId();
  if (!supabase || !eventId) return <RangoliScreen progress={[]} standings={[]} ties={[]} houses={0} places={3} queued={0} usage={[]} breakdown={[]} tied={[]} judges={[]} numbering="skip" outOf={100} />;

  const [{ data: progress }, { data: standings }, { count }] = await Promise.all([
    supabase.rpc("rangoli_progress", { p_event_id: eventId }),
    supabase.rpc("rangoli_standings", { p_event_id: eventId }),
    supabase.from("houses").select("id", { count: "exact", head: true }).eq("event_id", eventId),
  ]);

  // How many places count is the admin's own setting on the rangoli
  // competition, so changing it there changes what gets flagged as a tie.
  // The flag itself only appears once the standings do (D26).
  const { data: comp } = await supabase
    .from("competitions")
    .select("id, max_prize_places, mark_out_of")
    .eq("event_id", eventId)
    .eq("type", "judged")
    .limit(1)
    .maybeSingle();
  const places = comp?.max_prize_places ?? 3;
  const outOf = Number(comp?.mark_out_of ?? 100);

  // How many are already public. Shown so the button says what pressing
  // it will do, rather than leaving the admin guessing whether they
  // pressed it already. (D69)
  const { count: queued } = comp
    ? await supabase
        .from("results")
        .select("id", { count: "exact", head: true })
        .eq("competition_id", comp.id)
        .eq("status", "published")
    : { count: 0 };
  const [{ data: ties }, { data: usage }, { data: breakdown }, { data: tied }, { data: numbering }] = await Promise.all([
    supabase.rpc("rangoli_ties", { p_event_id: eventId, p_places: places }),
    // How many teams are out, what each has done, and which of them can
    // still be removed. (D67)
    supabase.rpc("judge_team_usage", { p_event_id: eventId }),
    // Who gave what. Empty until every team has sent, because it is built
    // on the standings, which refuse before then.
    supabase.rpc("rangoli_breakdown", { p_event_id: eventId }),
    // Houses level with each other, settled or not. A settled one still
    // has to be shown, so the admin can change their mind. (D84)
    supabase.rpc("rangoli_tied_houses", { p_event_id: eventId }),
    supabase.from("settings").select("value").eq("key", "rangoli_tie_numbering").maybeSingle(),
  ]);

  // Everybody with an account, because a team is a sheet and a pen, not
  // a rank: the organiser of the rope pulling can walk a street with
  // team B at nine and run his own game at two. (D99, D102) Switched-off
  // accounts are left out - they cannot sign in to mark anything.
  const { data: judges } = await supabase
    .from("profiles")
    .select("id, full_name, phone, role, judge_team_id, is_active")
    .eq("is_active", true)
    .order("full_name");

  return (
    <RangoliScreen
      progress={(progress ?? []) as TeamProgress[]}
      standings={(standings ?? []) as Standing[]}
      ties={(ties ?? []) as { place: number }[]}
      houses={count ?? 0}
      places={places}
      queued={queued ?? 0}
      usage={(usage ?? []) as TeamUsage[]}
      breakdown={(breakdown ?? []) as BreakdownRow[]}
      tied={(tied ?? []) as TiedHouse[]}
      judges={(judges ?? []) as JudgeRow[]}
      numbering={numbering?.value === "dense" ? "dense" : "skip"}
      outOf={outOf}
    />
  );
}
