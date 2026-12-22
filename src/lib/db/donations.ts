import { supabaseSSR, supabaseAnon } from "@/lib/supabase/server";

import { getActiveEventId } from "@/lib/db/competitions";
import { getPublicEvent } from "@/lib/db/public";
import type { Donation } from "@/lib/money";

export type { Donation } from "@/lib/money";
export { toPaise, toRupees } from "@/lib/money";

/** The whole book. Admin only — the policies see to that, not this file. */
export async function getDonations(): Promise<Donation[]> {
  const supabase = await supabaseSSR();
  if (!supabase) return [];

  const eventId = await getActiveEventId();
  if (!eventId) return [];

  const { data } = await supabase
    .from("donations")
    .select("id, donor_name, place, phone, amount, kind, note, received_on")
    .eq("event_id", eventId)
    .order("received_on", { ascending: false })
    .order("donor_name");

  return (data ?? []) as Donation[];
}

/**
 * How many gave and how much came in.
 *
 * Read through the anonymous client on purpose: the same function answers
 * the public page and the admin's own screen, and the database decides
 * which of them gets a number. If the rule is ever wrong, it is wrong in
 * one place.
 */
export async function getDonationTotal(): Promise<{ count: number; total: number }> {
  const eventId = await getActiveEventId();
  if (!eventId) return { count: 0, total: 0 };

  const supabase = await supabaseSSR();
  if (!supabase) return { count: 0, total: 0 };

  const { data } = await supabase.rpc("donations_total", { p_event_id: eventId });
  const row = Array.isArray(data) ? data[0] : data;
  return { count: Number(row?.donor_count ?? 0), total: Number(row?.total_amount ?? 0) };
}

/** What a visitor with the link sees: nothing at all until the admin opens it. */
export async function getPublicDonors(): Promise<{
  open: boolean;
  count: number;
  total: number;
  donors: { name: string; place: string | null; amount: number }[];
}> {
  // Anonymous client throughout: the public page must never depend on a
  // session, and the database decides what an anonymous reader may see.
  const supabase = supabaseAnon();
  const event = await getPublicEvent();
  if (!supabase || !event) return { open: false, count: 0, total: 0, donors: [] };
  const eventId = event.id;

  const { data: setting } = await supabase
    .from("settings").select("value").eq("key", "donors_public").maybeSingle();

  if (setting?.value !== true) return { open: false, count: 0, total: 0, donors: [] };

  const [{ data: rows }, { data: totals }] = await Promise.all([
    supabase
      .from("donations")
      .select("donor_name, place, amount")
      .eq("event_id", eventId)
      .order("amount", { ascending: false }),
    supabase.rpc("donations_total", { p_event_id: eventId }),
  ]);

  const t = Array.isArray(totals) ? totals[0] : totals;

  return {
    open: true,
    count: Number(t?.donor_count ?? 0),
    total: Number(t?.total_amount ?? 0),
    donors: (rows ?? []).map((r) => ({
      name: r.donor_name as string,
      place: (r.place as string | null) ?? null,
      amount: Number(r.amount),
    })),
  };
}
