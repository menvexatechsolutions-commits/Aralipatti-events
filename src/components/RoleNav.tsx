"use client";

import Link from "next/link";
import { useState } from "react";
import { useLang } from "@/i18n/LanguageProvider";

/**
 * The footer every signed-in home carries.
 *
 * Nobody should ever have to remember a path. Before this, a judge
 * reaching their house list had no link out of it at all — not to their
 * account, not even to sign out — and anyone wanting to see the public
 * winner list had to know to type `/results`. On the day, in a field,
 * that is the same as the screen not existing.
 */
export function RoleNav({ home }: { home: string }) {
  const { t } = useLang();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    await fetch("/api/auth/sign-out", { method: "POST" });
    window.location.assign("/login");
  }

  return (
    <nav className="mt-6 border-t border-line pt-3">
      <div className="flex flex-wrap gap-2">
        <NavLink href={home}>{t.nav.home}</NavLink>
        <NavLink href="/results">{t.nav.results}</NavLink>
        <NavLink href="/">{t.nav.publicPage}</NavLink>
        <NavLink href="/account">{t.nav.account}</NavLink>
      </div>

      <button
        type="button"
        onClick={signOut}
        disabled={busy}
        className="mt-2.5 h-11 w-full rounded-btn border border-field-line bg-white text-[13px] font-semibold text-ink disabled:opacity-50"
      >
        {t.nav.signOut}
      </button>
    </nav>
  );
}

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex h-10 items-center rounded-full border border-field-line bg-white px-3.5 text-[12.5px] font-semibold text-ink"
    >
      {children}
    </Link>
  );
}
