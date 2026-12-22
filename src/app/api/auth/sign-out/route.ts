import { NextResponse } from "next/server";
import { supabaseSSR } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST() {
  const supabase = await supabaseSSR();
  if (supabase) await supabase.auth.signOut();
  return NextResponse.json({ ok: true });
}
