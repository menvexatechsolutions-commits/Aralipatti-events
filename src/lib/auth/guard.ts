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

/**
 * For the judge screens, where the question is not what somebody's role
 * says but which team they are on. (D102) An organiser who walks a street
 * with team B at nine and runs the rope pulling at two is one person with
 * one account, and the database asks the same question: every judge
 * policy goes through current_judge_team(), which now reads the team and
 * not the role.
 */
export async function requireJudgeTeamOrAdminOrThrow(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new Error("Not signed in");
  if (!user.judgeTeamId && user.role !== "admin") throw new Error("Not allowed");
  return user;
}

export async function requireJudgeTeamOrThrow(): Promise<SessionUser & { judgeTeamId: string }> {
  const user = await getSessionUser();
  if (!user) throw new Error("Not signed in");
  if (!user.judgeTeamId) throw new Error("Not on a judge team");
  return user as SessionUser & { judgeTeamId: string };
}
