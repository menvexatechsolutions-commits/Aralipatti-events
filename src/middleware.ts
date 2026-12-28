import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Refreshes the session on every request, and keeps each role inside its
 * own area.
 *
 * This guards pages only. An API route is not protected by anything here —
 * it must call requireRole() itself. Middleware that looks like security
 * but is skipped by a direct fetch is worse than none, because it is
 * trusted.
 */

/**
 * Who may be in each area.
 *
 * The admin is allowed into the organiser area as well, because on the day
 * the admin is a person standing on the same ground: a game finishes, its
 * organiser is holding a rope or chasing a child, and the winners need
 * writing down now. The server action and the row-level policies already
 * let an admin record a result; only this fence was in the way.
 *
 * The judge area belongs to whoever is on a judge team, whatever else
 * they are. A judge screen is built around the team the signed-in person
 * is on, so the question that matters is whether they are on one - not
 * what their role says. (D102)
 */
const AREAS: Record<string, string[]> = {
  "/admin": ["admin"],
  "/organiser": ["organiser", "admin"],
  "/judge": ["judge"],
};

const HOME: Record<string, string> = {
  admin: "/admin",
  organiser: "/organiser",
  judge: "/judge",
};

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return response;

  const supabase = createServerClient(url, anon, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet) => {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // getUser, not getSession: this checks the token with Supabase rather
  // than trusting whatever the cookie claims to be.
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  const role = user?.app_metadata?.role as string | undefined;
  const onJudgeTeam = typeof user?.app_metadata?.judge_team_id === "string";

  const path = request.nextUrl.pathname;
  const area = Object.keys(AREAS).find((prefix) => path === prefix || path.startsWith(`${prefix}/`));
  const needsSession = Boolean(area) || path === "/account";

  if (needsSession && !user) {
    const to = request.nextUrl.clone();
    to.pathname = "/login";
    to.searchParams.set("next", path);
    return NextResponse.redirect(to);
  }

  const allowed = area
    ? AREAS[area].includes(role ?? "") || (area === "/judge" && onJudgeTeam)
    : true;

  if (area && !allowed) {
    // Signed in, wrong area. Send them to their own home rather than to an
    // error: on the day, a confused organiser needs their screen, not a 403.
    const to = request.nextUrl.clone();
    to.pathname = role && HOME[role] ? HOME[role] : "/login";
    to.search = "";
    return NextResponse.redirect(to);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
