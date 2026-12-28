"use server";

import { revalidatePath } from "next/cache";
import { requireRoleOrThrow } from "@/lib/auth/guard";
import { supabaseSSR, supabaseService } from "@/lib/supabase/server";

/**
 * Approving a request.
 *
 * There is no PIN here any more. The person chose one when they asked,
 * Supabase hashed it then, and it exists in readable form nowhere - so
 * there is nothing to show the admin and nothing to read out (D86). The
 * auth account already exists too; what approving does is insert the
 * profile row, which is the thing that turns an account that can do
 * nothing into an account with a role.
 *
 * A judge needs a team. Asked for here rather than after, because a
 * judge without one cannot mark anything and the shape constraint on
 * profiles would refuse the row in any case.
 */
export async function approveRequest(
  id: string,
  judgeTeamId: string | null,
): Promise<{ ok: true; name: string } | { error: string }> {
  await requireRoleOrThrow("admin");

  const supabase = await supabaseSSR();
  const service = supabaseService();
  if (!supabase || !service) return { error: "unconfigured" };

  const { data: req } = await supabase
    .from("access_requests")
    .select("id, full_name, phone, wants, status, auth_user_id")
    .eq("id", id)
    .maybeSingle();

  if (!req) return { error: "That request is gone." };
  if (req.status !== "pending") return { error: "That request has already been decided." };
  if (req.wants === "judge" && !judgeTeamId) {
    return { error: "Pick a judge team first - a judge without one cannot mark anything." };
  }
  if (!req.auth_user_id) {
    return { error: "This request has no account behind it. Ask them to send it again." };
  }

  // Already an account? Then somebody made it by hand in the meantime.
  // Mark the request decided rather than failing on a duplicate.
  const { data: existing } = await service
    .from("profiles")
    .select("id")
    .eq("phone", req.phone)
    .maybeSingle();

  if (!existing) {
    const { error: profileError } = await service.from("profiles").insert({
      id: req.auth_user_id,
      phone: req.phone,
      full_name: req.full_name,
      role: req.wants,
      judge_team_id: req.wants === "judge" ? judgeTeamId : null,
    });
    if (profileError) return { error: profileError.message };
  }

  const { error: decideError } = await supabase.rpc("decide_access_request", {
    p_id: id,
    p_status: "approved",
  });
  if (decideError) return { error: decideError.message };

  revalidatePath("/admin/requests");
  revalidatePath("/admin/people");
  revalidatePath("/admin");
  return { ok: true, name: req.full_name as string };
}

/**
 * Turning one down.
 *
 * The auth account made when they asked goes with it. Left behind it
 * would be a dormant row in auth.users that can do nothing but still
 * holds that phone number, so the same person could never ask again.
 */
export async function declineRequest(id: string): Promise<{ ok: true } | { error: string }> {
  await requireRoleOrThrow("admin");

  const supabase = await supabaseSSR();
  const service = supabaseService();
  if (!supabase || !service) return { error: "unconfigured" };

  const { data: req } = await supabase
    .from("access_requests")
    .select("id, status, auth_user_id")
    .eq("id", id)
    .maybeSingle();

  if (!req) return { error: "That request is gone." };

  const { error } = await supabase.rpc("decide_access_request", {
    p_id: id,
    p_status: "declined",
  });
  if (error) return { error: error.message };

  if (req.auth_user_id) {
    await service.auth.admin.deleteUser(req.auth_user_id as string);
  }

  revalidatePath("/admin/requests");
  revalidatePath("/admin");
  return { ok: true };
}
