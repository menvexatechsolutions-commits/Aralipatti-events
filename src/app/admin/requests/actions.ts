"use server";

import { revalidatePath } from "next/cache";
import { requireRoleOrThrow } from "@/lib/auth/guard";
import { supabaseSSR, supabaseService } from "@/lib/supabase/server";
import { phoneToEmail, pinToPassword } from "@/lib/auth/phone";

/** Four digits, never starting with 0 so nobody loses one writing it down. */
function newPin(): string {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 9000;
  return String(1000 + n);
}

/**
 * Approving a request: the account is made here, with a PIN the admin
 * reads out.
 *
 * The service role bypasses every policy, which is exactly why the role
 * check is the first line and why the PIN is returned once and never
 * stored anywhere readable.
 *
 * A judge needs a team. If the admin has not picked one the request is
 * left waiting rather than approved into a half-account, because a judge
 * without a team cannot mark anything and the shape constraint on
 * profiles would refuse it anyway.
 */
export async function approveRequest(
  id: string,
  judgeTeamId: string | null,
): Promise<{ ok: true; pin: string; name: string } | { error: string }> {
  await requireRoleOrThrow("admin");

  const supabase = await supabaseSSR();
  const service = supabaseService();
  if (!supabase || !service) return { error: "unconfigured" };

  const { data: req } = await supabase
    .from("access_requests")
    .select("id, full_name, phone, wants, status")
    .eq("id", id)
    .maybeSingle();

  if (!req) return { error: "That request is gone." };
  if (req.status !== "pending") return { error: "That request has already been decided." };
  if (req.wants === "judge" && !judgeTeamId) {
    return { error: "Pick a judge team first - a judge without one cannot mark anything." };
  }

  const pin = newPin();
  const teamId = req.wants === "judge" ? judgeTeamId : null;

  const { data: created, error: createError } = await service.auth.admin.createUser({
    email: phoneToEmail(req.phone as string),
    password: pinToPassword(pin),
    email_confirm: true,
    app_metadata: {
      role: req.wants,
      full_name: req.full_name,
      phone: req.phone,
      judge_team_id: teamId,
    },
  });

  if (createError || !created?.user) {
    // Most often: the number became an account between the request being
    // sent and this press.
    return { error: createError?.message ?? "The account could not be made." };
  }

  const { error: profileError } = await service.from("profiles").insert({
    id: created.user.id,
    phone: req.phone,
    full_name: req.full_name,
    role: req.wants,
    judge_team_id: teamId,
  });

  if (profileError) {
    // An auth user with no profile can do nothing at all, but it would
    // sit there confusing the next person. Take it back out.
    await service.auth.admin.deleteUser(created.user.id);
    return { error: profileError.message };
  }

  const { error: decideError } = await supabase.rpc("decide_access_request", {
    p_id: id,
    p_status: "approved",
  });
  if (decideError) return { error: decideError.message };

  revalidatePath("/admin/requests");
  revalidatePath("/admin/people");
  revalidatePath("/admin");
  return { ok: true, pin, name: req.full_name as string };
}

/** Turning one down. Nothing is created; the row stays, on the record. */
export async function declineRequest(id: string): Promise<{ ok: true } | { error: string }> {
  await requireRoleOrThrow("admin");

  const supabase = await supabaseSSR();
  if (!supabase) return { error: "unconfigured" };

  const { error } = await supabase.rpc("decide_access_request", {
    p_id: id,
    p_status: "declined",
  });
  if (error) return { error: error.message };

  revalidatePath("/admin/requests");
  revalidatePath("/admin");
  return { ok: true };
}
