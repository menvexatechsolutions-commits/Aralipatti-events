import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/session";
import { supabaseService } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Which team a judge walks with.
 *
 * A judge is not a rank, only somebody holding a sheet for one of the
 * teams, and who holds which sheet is settled on the morning. So it is
 * changed where the teams are made, not on a separate accounts screen.
 *
 * Two places have to agree. profiles.judge_team_id is what every policy
 * reads - current_judge_team() looks there. The auth account's metadata
 * is what the signed-in session carries, and the screens read it from
 * there without a round trip. Writing only one of them leaves a judge
 * marking houses for the team they used to be in, which no error would
 * ever show. Both are written here, profile first, and if the metadata
 * fails the profile goes back.
 */
export async function POST(request: Request) {
  const gate = await requireRole("admin");
  if ("denied" in gate) return gate.denied;

  const supabase = supabaseService();
  if (!supabase) return NextResponse.json({ ok: false, error: "unconfigured" }, { status: 503 });

  const body = await request.json().catch(() => null);
  const profileId = String(body?.profile_id ?? "");
  // null means take them off the team they are on.
  const teamId = body?.team_id ? String(body.team_id) : null;

  if (!profileId) {
    return NextResponse.json({ ok: false, error: "missing" }, { status: 400 });
  }

  const { data: person } = await supabase
    .from("profiles")
    .select("id, role, judge_team_id, full_name")
    .eq("id", profileId)
    .maybeSingle();

  if (!person) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });

  // Anybody may walk with a team - the organiser of the rope pulling,
  // the admin, a neighbour. (D102) The one person who may not be left
  // without a team is somebody whose only role is judge: they would be
  // able to sign in and do nothing at all.
  if (!teamId && person.role === "judge") {
    return NextResponse.json({ ok: false, error: "judge_needs_team" }, { status: 400 });
  }

  const team = teamId
    ? (
        await supabase
          .from("judge_teams")
          .select("id, name, submitted_at")
          .eq("id", teamId)
          .maybeSingle()
      ).data
    : null;

  if (teamId && !team) return NextResponse.json({ ok: false, error: "no_team" }, { status: 404 });

  const previous = person.judge_team_id;
  if (previous === teamId) return NextResponse.json({ ok: true, unchanged: true });

  // Taking the last person out of a team that is halfway through its
  // round leaves a team that exists, has marks, and can never press
  // finish - and the averages stay shut until every team has. Nobody
  // would connect the empty result at noon to a reshuffle at nine, so it
  // is refused here with the reason.
  if (previous) {
    const [{ count: left }, { count: marks }, { data: oldTeam }] = await Promise.all([
      supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("judge_team_id", previous)
        .neq("id", profileId),
      supabase
        .from("rangoli_scores")
        .select("house_id", { count: "exact", head: true })
        .eq("judge_team_id", previous),
      supabase.from("judge_teams").select("name, submitted_at").eq("id", previous).maybeSingle(),
    ]);

    if (!left && (marks ?? 0) > 0 && !oldTeam?.submitted_at) {
      return NextResponse.json(
        { ok: false, error: "would_strand", team: oldTeam?.name ?? "", marks: marks ?? 0 },
        { status: 409 },
      );
    }
  }

  const { error } = await supabase
    .from("profiles")
    .update({ judge_team_id: teamId })
    .eq("id", profileId);

  if (error) return NextResponse.json({ ok: false, error: "server" }, { status: 500 });

  const { data: account } = await supabase.auth.admin.getUserById(profileId);
  const meta = { ...(account?.user?.app_metadata ?? {}), judge_team_id: teamId };
  const { error: metaError } = await supabase.auth.admin.updateUserById(profileId, {
    app_metadata: meta,
  });

  if (metaError) {
    await supabase.from("profiles").update({ judge_team_id: previous }).eq("id", profileId);
    return NextResponse.json({ ok: false, error: "metadata" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, name: person.full_name, team: team?.name ?? null });
}
