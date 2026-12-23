import { cache } from "react";
import { supabaseSSR } from "@/lib/supabase/server";
import { isRole, type Role } from "@/lib/auth/roles";

export { HOME, isRole, type Role } from "@/lib/auth/roles";

export type SessionUser = {
  id: string;
  role: Role;
  name: string;
  phone: string;
  judgeTeamId: string | null;
};

/**
 * The signed-in user, or null.
 *
 * Role comes from `app_metadata`, which only the service role can write.
 * It is carried in the signed token, so a judge cannot edit it in the
 * browser: the signature would stop matching.
 *
 * The cost of reading it from the token is that a change takes effect at
 * the user's next sign-in, not instantly. Batch 1.5 closes that for the
 * paths where it matters, by having the database check the profile row.
 *
 * Wrapped in React's `cache`, so one request asks Supabase once however
 * many times this is called while rendering. `auth.getUser()` is a
 * network call, not a cookie read — it has to be, because a cookie the
 * browser can edit is not an answer to "who is this". Calling it four
 * times down one page was four round trips nobody needed.
 */
export const getSessionUser = cache(async function getSessionUser(): Promise<SessionUser | null> {
  const supabase = await supabaseSSR();
  if (!supabase) return null;

  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return null;

  const meta = (user.app_metadata ?? {}) as Record<string, unknown>;
  if (!isRole(meta.role)) return null;   // half-made account: treat as not signed in

  return {
    id: user.id,
    role: meta.role,
    name: typeof meta.full_name === "string" ? meta.full_name : "—",
    phone: typeof meta.phone === "string" ? meta.phone : (user.email?.split("@")[0] ?? "—"),
    judgeTeamId: typeof meta.judge_team_id === "string" ? meta.judge_team_id : null,
  };
});

/**
 * For API routes. Returns the user, or a Response to return as-is.
 *
 * Every admin route must start with this. The pages are guarded in
 * middleware, but middleware does not protect a route called straight from
 * the console, and that is how anyone would actually try it.
 */
export async function requireRole(
  ...allowed: Role[]
): Promise<{ user: SessionUser } | { denied: Response }> {
  const user = await getSessionUser();

  if (!user) {
    return {
      denied: new Response(JSON.stringify({ ok: false, error: "not_signed_in" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    };
  }

  if (!allowed.includes(user.role)) {
    return {
      denied: new Response(JSON.stringify({ ok: false, error: "forbidden" }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      }),
    };
  }

  return { user };
}
