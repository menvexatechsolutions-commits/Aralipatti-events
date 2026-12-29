"use server";

import { revalidatePath } from "next/cache";
import { requireRoleOrThrow } from "@/lib/auth/guard";
import { supabaseSSR } from "@/lib/supabase/server";
import { getActiveEventId } from "@/lib/db/competitions";

export async function addHouse(input: { house_no: string; owner_name: string; owner_name_ta?: string; street: string; owner_phone: string }) {
  await requireRoleOrThrow("admin");
  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  // D31: the door number is optional, because not every house has one.
  // The owner's name is not: without it nobody can tell which house this is.
  const house_no = input.house_no.trim() || null;
  const owner_name = input.owner_name.trim();
  if (!owner_name) return { error: "An owner's name is needed." };

  const eventId = await getActiveEventId();
  if (!eventId) return { error: "No active event." };

  const phone = input.owner_phone.replace(/\D/g, "") || null;
  if (phone && !/^[6-9][0-9]{9}$/.test(phone)) {
    return { error: "That does not look like a 10-digit mobile number." };
  }

  const { error } = await supabase.from("houses").insert({
    event_id: eventId,
    house_no,
    owner_name,
    owner_name_ta: input.owner_name_ta?.trim() || null,
    street: input.street.trim() || null,
    owner_phone: phone,
  });

  if (error) {
    // A duplicate is not a failure, it is a house somebody already added.
    // Say whose, so the person at the gate knows to go and mark it.
    if (error.code === "23505") {
      const { data: existing } = await supabase
        .from("houses")
        .select("house_no, owner_name")
        .or(phone ? `owner_phone.eq.${phone},house_no.eq.${house_no ?? ""}` : `house_no.eq.${house_no ?? ""}`)
        .limit(1)
        .maybeSingle();
      return {
        error: existing
          ? `Already on the list as ${existing.house_no ? existing.house_no + " · " : ""}${existing.owner_name}.`
          : "That house is already on the list.",
      };
    }
    return { error: error.message };
  }

  revalidatePath("/admin/houses");
  revalidatePath("/admin");
  return { ok: true as const };
}

export async function updateHouse(input: { id: string; house_no: string; owner_name: string; owner_name_ta?: string; street: string; owner_phone: string }) {
  await requireRoleOrThrow("admin");
  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  const { error } = await supabase
    .from("houses")
    .update({
      house_no: input.house_no.trim() || null,
      owner_name: input.owner_name.trim(),
      owner_name_ta: input.owner_name_ta?.trim() || null,
      street: input.street.trim() || null,
      owner_phone: input.owner_phone.replace(/\D/g, "") || null,
    })
    .eq("id", input.id);

  if (error) return { error: error.code === "23505" ? "Another house already has that number or mobile number." : error.message };
  revalidatePath("/admin/houses");
  return { ok: true as const };
}

export async function removeHouse(id: string) {
  await requireRoleOrThrow("admin");
  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  // This used to claim the foreign key refused it. The key was `on
  // delete cascade`, so the delete went through and took every team's
  // marks with it, quietly, while the screen said it had been refused
  // (D82). It is genuinely refused now, and the database writes the
  // sentence: which house, how many marks, how many teams.
  const { error } = await supabase.from("houses").delete().eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/admin/houses");
  revalidatePath("/admin");
  return { ok: true as const };
}
