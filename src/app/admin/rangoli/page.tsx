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
  if (!supabase || !eventId) return <RangoliScreen progress={[]} standings={[]} ties={[]} houses={0} places={3} queued={0} usage={[]} />;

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
    .select("id, max_prize_places")
    .eq("event_id", eventId)
    .eq("type", "judged")
    .maybeSingle();
  const places = comp?.max_prize_places ?? 3;

  // How many of the top N are already sitting in the approval queue or
  // published. Shown so the button says what pressing it will do rather
  // than leaving the admin to guess whether they pressed it already.
  const { count: queued } = comp
    ? await supabase
        .from("results")
        .select("id", { count: "exact", head: true })
        .eq("competition_id", comp.id)
    : { count: 0 };
  const [{ data: ties }, { data: usage }] = await Promise.all([
    supabase.rpc("rangoli_ties", { p_event_id: eventId, p_places: places }),
    // How many teams are out, what each has done, and which of them can
    // still be removed. (D67)
    supabase.rpc("judge_team_usage", { p_event_id: eventId }),
  ]);

  return (
    <RangoliScreen
      progress={(progress ?? []) as TeamProgress[]}
      standings={(standings ?? []) as Standing[]}
      ties={(ties ?? []) as { place: number }[]}
      houses={count ?? 0}
      places={places}
      queued={queued ?? 0}
      usage={(usage ?? []) as TeamUsage[]}
    />
  );
}
