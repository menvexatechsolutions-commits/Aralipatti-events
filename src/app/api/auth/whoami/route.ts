import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";

/**
 * Which area, if any, the person reading this page belongs to.
 *
 * The public pages are cached and served to everyone alike, so they
 * cannot be built around who is reading them. This is asked from the
 * browser after the page is on screen, and it answers with a role and
 * nothing else - no name, no phone, no id. An anonymous villager gets
 * null and the page carries on exactly as it did.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser().catch(() => null);
  return NextResponse.json(
    { role: user?.role ?? null },
    { headers: { "cache-control": "no-store" } },
  );
}
