import { getSessionUser, type Role, type SessionUser } from "@/lib/auth/session";

/**
 * For server actions, which cannot return a Response the way an API route
 * can. Throws instead, which Next turns into a 500 — the caller sees a
 * failure, not a silent success on data they were not allowed to touch.
 *
 * Every server action starts with this. A server action is a POST endpoint
 * with a generated name: being hard to guess is not a guard.
 */
export async function requireRoleOrThrow(...allowed: Role[]): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new Error("Not signed in");
  if (!allowed.includes(user.role)) throw new Error("Not allowed");
  return user;
}
