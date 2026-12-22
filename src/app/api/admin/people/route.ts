import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/session";
import { supabaseService } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Everyone with an account. Admin only.
 *
 * This is the route the batch 1.4 check attacks: an organiser calling it
 * from the browser console, not clicking through a screen. Nothing in the
 * interface protects it, so requireRole has to.
 *
 * It uses the service role afterwards, because `profiles` has no read
 * policy until batch 1.5. That makes the check above the only thing
 * standing in the way, which is exactly why it is the first line.
 */
export async function GET() {
  const gate = await requireRole("admin");
  if ("denied" in gate) return gate.denied;

  const supabase = supabaseService();
  if (!supabase) return NextResponse.json({ ok: false, error: "unconfigured" }, { status: 503 });

  const { data, error } = await supabase
    .from("profiles")
    .select("id, phone, full_name, role, judge_team_id, is_active")
    .order("role")
    .order("full_name");

  if (error) return NextResponse.json({ ok: false, error: "server" }, { status: 500 });

  return NextResponse.json({ ok: true, people: data });
}
