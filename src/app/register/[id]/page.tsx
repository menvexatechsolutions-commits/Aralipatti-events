import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { supabaseSSR } from "@/lib/supabase/server";
import RegisterScreen, { type TeamRow, type PlayerRow } from "./RegisterScreen";

export const dynamic = "force-dynamic";

/** The two kinds that are registered before the game (D3). */
const NEEDS_REGISTRATION = new Set(["team", "registered_individual"]);

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "admin" && user.role !== "organiser") redirect("/");

  const supabase = await supabaseSSR();
  if (!supabase) notFound();

  const { data: comp } = await supabase
    .from("competitions")
    .select("id, name_ta, name_en, type, organiser_id, team_format")
    .eq("id", id)
    .maybeSingle();

  if (!comp) notFound();

  // The screen is read-only for anyone but the admin and this
  // competition's own organiser. The database refuses their writes
  // anyway; this just stops the buttons promising something they cannot
  // deliver.
  const mine = user.role === "admin" || comp.organiser_id === user.id;

  let teams: TeamRow[] = [];
  let players: PlayerRow[] = [];

  if (comp.type === "team") {
    const { data } = await supabase
      .from("teams")
      .select("id, name, captain_name, street, team_members (id, plain_name)")
      .eq("competition_id", id)
      .order("name");

    teams = (data ?? []).map((t) => ({
      id: t.id as string,
      name: t.name as string,
      captain: (t.captain_name as string | null) ?? null,
      street: (t.street as string | null) ?? null,
      members: ((t.team_members ?? []) as { id: string; plain_name: string | null }[])
        .map((m) => ({ id: m.id, name: m.plain_name ?? "" }))
        .filter((m) => m.name),
    }));
  } else if (comp.type === "registered_individual") {
    const { data } = await supabase
      .from("registrations")
      .select("id, participants (id, name, father_name, age, gender)")
      .eq("competition_id", id)
      .not("participant_id", "is", null);

    players = (data ?? [])
      .map((r) => {
        const p = r.participants as unknown as {
          id: string; name: string; father_name: string | null;
          age: number | null; gender: string | null;
        } | null;
        if (!p) return null;
        return {
          registrationId: r.id as string,
          name: p.name,
          father: p.father_name,
          age: p.age,
          gender: p.gender,
        };
      })
      .filter((p): p is PlayerRow => p !== null)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  // Who is standing in, and who could be asked to. Only the competition's
  // own organiser sees the controls; a stand-in sees the list but cannot
  // add to it.
  const { data: helperRows } = await supabase
    .from("competition_helpers")
    .select("id, profile_id")
    .eq("competition_id", id);

  const helperIds = (helperRows ?? []).map((h) => h.profile_id as string);

  const { data: people } = await supabase
    .from("profiles")
    .select("id, full_name, phone, role, is_active")
    .in("role", ["organiser", "admin"])
    .eq("is_active", true);

  const byId = new Map((people ?? []).map((p) => [p.id as string, p]));

  const standins = (helperRows ?? []).map((h) => ({
    id: h.id as string,
    name: (byId.get(h.profile_id as string)?.full_name as string) ?? "—",
  }));

  const candidates = (people ?? [])
    .filter((p) => p.id !== comp.organiser_id && !helperIds.includes(p.id as string))
    .map((p) => ({ id: p.id as string, name: p.full_name as string }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <RegisterScreen
      standins={standins}
      candidates={candidates}
      canManageStandins={user.role === "admin" || comp.organiser_id === user.id}
      competitionId={comp.id as string}
      nameTa={comp.name_ta as string}
      nameEn={comp.name_en as string}
      type={comp.type as string}
      needsRegistration={NEEDS_REGISTRATION.has(comp.type as string)}
      mine={mine}
      backTo={user.role === "admin" ? "/admin/competitions" : "/organiser"}
      teams={teams}
      players={players}
    />
  );
}
