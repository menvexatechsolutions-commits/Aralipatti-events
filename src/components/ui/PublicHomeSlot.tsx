"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { HOME, isRole, type Role } from "@/lib/auth/roles";

/**
 * The third place in the public footer.
 *
 * For a villager it says "sign in", which is what it has always said.
 * For somebody already signed in it says where they came from and takes
 * them back there. Without it, an admin who taps Results to check the
 * board has no way home but the browser's back arrow, and on a phone
 * held in one hand in a crowd that is no way at all.
 *
 * The public pages are cached for everyone alike, so this is asked from
 * the browser once the page is up. Until the answer comes the link reads
 * "sign in", which is the right answer for almost everyone who opens it.
 */
export function PublicHomeSlot({ on }: { on: boolean }) {
  const { t } = useLang();
  const [role, setRole] = useState<Role | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/auth/whoami", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && d && isRole(d.role)) setRole(d.role);
      })
      .catch(() => {
        /* offline, or not signed in: the sign-in link is still correct */
      });
    return () => {
      alive = false;
    };
  }, []);

  const label = role
    ? { admin: t.admin.dash, organiser: t.entry.myCompetitions, judge: t.judge.houses }[role]
    : t.pub.signIn;

  return (
    <Link
      href={role ? HOME[role] : "/login"}
      aria-current={on && !role ? "page" : undefined}
      className={`flex min-h-tap min-w-0 flex-col items-center justify-center gap-[3px] rounded-tile px-1 py-1 ${
        on && !role ? "bg-tint text-maroon" : "text-muted"
      }`}
    >
      {role ? (
        <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M3.5 10.5 12 4l8.5 6.5" />
          <path d="M5.5 9.5V19a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />
        </svg>
      )}
      <span className={`w-full truncate text-center text-[10.5px] ${on && !role ? "font-bold" : "font-semibold"}`}>
        {label}
      </span>
    </Link>
  );
}
