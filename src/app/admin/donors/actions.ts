"use server";

import { revalidatePath } from "next/cache";
import { requireRoleOrThrow } from "@/lib/auth/guard";
import { supabaseSSR } from "@/lib/supabase/server";
import { getActiveEventId } from "@/lib/db/competitions";
import { toPaise } from "@/lib/money";

type Fail = { error: string };

async function client() {
  await requireRoleOrThrow("admin");
  return supabaseSSR();
}

export async function addDonation(input: {
  name: string;
  place: string;
  phone: string;
  amount: string;
  kind: "cash" | "upi" | "kind";
  note: string;
}): Promise<{ ok: true } | Fail> {
  const supabase = await client();
  if (!supabase) return { error: "unconfigured" };

  const name = input.name.trim();
  if (!name) return { error: "A name is needed." };

  const amount = toPaise(input.amount);
  if (amount === null || amount <= 0) return { error: "Enter the amount in rupees, for example 500 or 500.50." };
  if (amount > 10000000000) return { error: "That is more than one crore. Check the figure." };

  const eventId = await getActiveEventId();
  if (!eventId) return { error: "No event is running." };

  const { error } = await supabase.from("donations").insert({
    event_id: eventId,
    donor_name: name,
    place: input.place.trim() || null,
    phone: input.phone.replace(/\D/g, "").slice(-10) || null,
    amount,
    kind: input.kind,
    note: input.note.trim() || null,
  });

  if (error) {
    if (error.code === "42501") return { error: "Only an admin can record a donation." };
    return { error: error.message };
  }

  revalidatePath("/admin/donors");
  revalidatePath("/");
  return { ok: true };
}

/**
 * Removing a line is allowed, because a figure typed twice has to be
 * fixable. It is not quiet: the audit trigger keeps the row that was
 * deleted, with who deleted it, so the book can always be reconciled.
 */
export async function removeDonation(id: string): Promise<{ ok: true } | Fail> {
  const supabase = await client();
  if (!supabase) return { error: "unconfigured" };

  const { error, count } = await supabase
    .from("donations").delete({ count: "exact" }).eq("id", id);

  if (error) return { error: error.message };
  if (!count) return { error: "Nothing was removed." };

  revalidatePath("/admin/donors");
  revalidatePath("/");
  return { ok: true };
}

/** Show the donor list on the public page, or stop showing it. */
export async function setDonorsPublic(open: boolean): Promise<{ ok: true } | Fail> {
  const supabase = await client();
  if (!supabase) return { error: "unconfigured" };

  const { error } = await supabase
    .from("settings")
    .upsert({ key: "donors_public", value: open }, { onConflict: "key" });

  if (error) return { error: error.message };

  revalidatePath("/admin/donors");
  revalidatePath("/");
  return { ok: true };
}
