import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * Health check, and the thing a daily scheduler should call.
 *
 * It runs a real query, so Supabase counts the project as active. Pinging the
 * results page would not: that is served from the CDN, the database never sees
 * it, and a free project pauses while the monitor still shows green.
 */
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const started = Date.now();
  const supabase = supabaseServer();

  if (!supabase) {
    return NextResponse.json(
      { ok: false, database: "unconfigured", detail: "Supabase keys are not set" },
      { status: 503 },
    );
  }

  // Row-level security applies. Until batch 1.5 writes policies this reads
  // nothing, which is expected and still a real round trip to the database.
  const { error } = await supabase.from("events").select("id").limit(1);

  if (error) {
    return NextResponse.json(
      { ok: false, database: "error", detail: error.message },
      { status: 503 },
    );
  }

  return NextResponse.json(
    { ok: true, database: "reachable", ms: Date.now() - started, at: new Date().toISOString() },
    { status: 200, headers: { "cache-control": "no-store" } },
  );
}
