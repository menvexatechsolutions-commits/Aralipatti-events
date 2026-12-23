"use server";

import { revalidatePath } from "next/cache";
import { requireRoleOrThrow } from "@/lib/auth/guard";
import { supabaseSSR } from "@/lib/supabase/server";
import { getActiveEventId } from "@/lib/db/competitions";

/**
 * Send the top N houses to the approval queue.
 *
 * The number is the rangoli competition's own `max_prize_places`, so
 * raising it from three to fifty is a setting the admin changes, not a
 * number anybody has to re-type here. Nothing goes public: these land as
 * `pending_approval` like every other result (D12, D58).
 */
export async function publishRangoli(): Promise<
  { ok: true; written: number; places: number } | { error: string }
> {
  await requireRoleOrThrow("admin");

  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  const eventId = await getActiveEventId();
  if (!eventId) return { error: "No event is running." };

  const { data, error } = await supabase.rpc("rangoli_publish", { p_event_id: eventId });
  if (error) return { error: error.message };

  const row = Array.isArray(data) ? data[0] : data;

  revalidatePath("/admin/rangoli");
  revalidatePath("/admin/approvals");
  revalidatePath("/admin");

  return { ok: true, written: Number(row?.written ?? 0), places: Number(row?.places ?? 0) };
}
