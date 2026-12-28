"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import {
  AppShell,
  HomeNav,
  IconHome,
  IconList,
  IconPerson,
  KolamCorner,
  LanguageToggle,
} from "@/components/ui";

/**
 * Every admin screen but the printed sheet sits in this.
 *
 * It used to be a flat maroon bar, a title, and an underlined "back"
 * word below it — a header that told you where you were and nothing
 * else. Two problems with that on the day. The admin screens looked
 * like a different, older app than the home screen they were opened
 * from. And the only way out of any of them was that one small word, so
 * anybody who wanted the public page or their own account had to know a
 * URL.
 *
 * Now it wears the same kolam masthead as everything else, and it ends
 * with the same bar of four the home screens end with. The back arrow is
 * a thumb-sized target rather than a word.
 */
export function AdminShell({
  title,
  sub,
  back,
  action,
  children,
}: {
  title: string;
  /** One quiet line under the title: a count, a state. */
  sub?: string | null;
  back?: string;
  /** A control that belongs beside the title, e.g. "Add new". */
  action?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useLang();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    await fetch("/api/auth/sign-out", { method: "POST" });
    window.location.assign("/login");
  }

  return (
    <AppShell fixed>
      <header className="relative shrink-0 overflow-hidden bg-maroon-deep px-[18px] pb-[18px] pt-3 text-[#FFF3DF]">
        <KolamCorner className="pointer-events-none absolute -left-7 -top-6 opacity-[0.26]" size={118} />
        <KolamCorner className="pointer-events-none absolute -right-7 -top-6 -scale-x-100 opacity-[0.26]" size={118} />

        <div className="relative flex items-center justify-between gap-2">
          {back ? (
            <Link
              href={back}
              className="-ml-1 flex min-h-[36px] items-center gap-1 rounded-btn px-1 text-[12.5px] font-bold text-gold-warm"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <path d="M15 19l-7-7 7-7" />
              </svg>
              <span className="truncate">{t.admin.back}</span>
            </Link>
          ) : (
            <span />
          )}
          <LanguageToggle onDark />
        </div>

        <p className="relative mt-1.5 text-[11px] font-semibold tracking-[0.6px] text-gold-pale">
          {t.admin.dash}
        </p>

        <div className="relative mt-[3px] flex items-start justify-between gap-3">
          <h1 className="min-w-0 flex-1 text-[21px] font-extrabold leading-[1.2] tracking-[-0.3px]">
            {title}
          </h1>
          {action ? <div className="flex-none">{action}</div> : null}
        </div>
        {sub ? (
          <p className="relative mt-[5px] text-[12.5px] leading-snug text-[#F3C9A0]">{sub}</p>
        ) : null}
      </header>

      <div className="grain min-h-0 flex-1 overflow-y-auto px-[18px] pb-4 pt-3.5">{children}</div>

      <HomeNav
        current={back ? "" : "/admin"}
        signOutLabel={t.nav.signOut}
        onSignOut={signOut}
        busy={busy}
        items={[
          { href: "/admin", label: t.admin.dash, icon: <IconHome size={20} /> },
          { href: "/results", label: t.nav.results, icon: <IconList size={20} /> },
          { href: "/account", label: t.nav.account, icon: <IconPerson size={20} /> },
        ]}
      />
    </AppShell>
  );
}
