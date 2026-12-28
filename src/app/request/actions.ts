"use server";

import { supabaseAnon } from "@/lib/supabase/server";

/**
 * Asking for an account, from the public page.
 *
 * Deliberately not Supabase's own sign-up: that would make a real
 * account the moment somebody filled the form. This writes a request
 * that an admin reads. No account exists until they approve it.
 *
 * The anon key is used on purpose. There is nothing here that needs more
 * than a stranger's rights, and the database function does the checking
 * a stranger cannot be trusted with.
 */
export async function requestAccess(input: {
  name: string;
  phone: string;
  wants: "organiser" | "judge";
  note: string;
}): Promise<{ ok: true } | { error: "name" | "phone" | "wants" | "full" | "server" }> {
  const supabase = supabaseAnon();
  if (!supabase) return { error: "server" };

  const { data, error } = await supabase.rpc("request_access", {
    p_name: input.name,
    p_phone: input.phone,
    p_wants: input.wants,
    p_note: input.note,
  });

  if (error) return { error: "server" };
  if (data === "sent") return { ok: true };
  return { error: (data as "name" | "phone" | "wants" | "full") ?? "server" };
}
