"use server";

import { revalidatePath } from "next/cache";
import { requireRoleOrThrow } from "@/lib/auth/guard";
import { supabaseSSR } from "@/lib/supabase/server";
import { getActiveEventId } from "@/lib/db/competitions";

export async function addHouse(input: { house_no: string; owner_name: string; street: string }) {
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

  const { error } = await supabase.from("houses").insert({
    event_id: eventId,
    house_no,
    owner_name,
    street: input.street.trim() || null,
  });

  if (error) {
    if (error.code === "23505") return { error: `House ${house_no} is already on the list.` };
    return { error: error.message };
  }

  revalidatePath("/admin/houses");
  revalidatePath("/admin");
  return { ok: true as const };
}

export async function updateHouse(input: { id: string; house_no: string; owner_name: string; street: string }) {
  await requireRoleOrThrow("admin");
  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  const { error } = await supabase
    .from("houses")
    .update({
      house_no: input.house_no.trim() || null,
      owner_name: input.owner_name.trim(),
      street: input.street.trim() || null,
    })
    .eq("id", input.id);

  if (error) return { error: error.code === "23505" ? "Another house already has that number." : error.message };
  revalidatePath("/admin/houses");
  return { ok: true as const };
}

export async function removeHouse(id: string) {
  await requireRoleOrThrow("admin");
  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  // Refused once a judge has marked it, by the foreign key. Deleting a
  // house mid-judging would silently drop somebody's marks.
  const { error } = await supabase.from("houses").delete().eq("id", id);
  if (error) return { error: "This house already has marks against it, so it cannot be removed." };

  revalidatePath("/admin/houses");
  revalidatePath("/admin");
  return { ok: true as const };
}
