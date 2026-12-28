"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { KolamCorner } from "./Kolam";
import { LanguageToggle } from "./LanguageToggle";

/**
 * The chrome of the four screens the whole village sees: the invitation,
 * the winner list, a full mark list, and the two sign-in screens behind
 * them.
 *
 * These are the only screens most people will ever open, usually once,
 * from a WhatsApp link, on a cheap phone, held by somebody who has never
 * used the app and never will again. So they carry more ornament than
 * the working screens, not less: the masthead is the poster that used to
 * be pasted on the wall, and it should look like one.
 *
 * Three rules:
 *
 *  - Every public screen opens with the same maroon masthead, so the
 *    winner list is recognisably the same festival as the invitation.
 *  - The way between them is a bar of exactly three, side by side,
 *    always on one line. The old one wrapped to two lines on a real
 *    phone, which is what made the page look unfinished.
 *  - Nothing here is a control a villager can get wrong. There is no
 *    state to lose, so every tap is reversible.
 */

/* ------------------------------------------------------------------ */
/* the masthead                                                        */
/* ------------------------------------------------------------------ */

/**
 * The full poster head, for the invitation itself: eyebrow, place,
 * title and the dates on a ring.
 */
export function PublicMast({
  eyebrow,
  place,
  title,
  dates,
}: {
  eyebrow: string;
  place: string;
  title: string;
  dates: string;
}) {
  return (
    <header className="relative shrink-0 overflow-hidden bg-maroon-deep px-5 pb-6 pt-3.5 text-center text-[#FFF3DF]">
      <KolamCorner className="pointer-events-none absolute -left-4 -top-3 opacity-45" size={132} />
      <KolamCorner className="pointer-events-none absolute -right-4 -top-3 -scale-x-100 opacity-45" size={132} />
      <KolamCorner className="pointer-events-none absolute -bottom-7 left-1/2 -translate-x-1/2 opacity-[0.18]" size={150} />

      <div className="relative flex justify-end">
        <LanguageToggle onDark />
      </div>

      <p className="relative mt-2 text-[11.5px] font-semibold tracking-[0.6px] text-gold-pale">
        {eyebrow}
      </p>

      <p className="relative mt-2.5 text-[14px] font-semibold text-gold-warm">{place}</p>

      <h1 className="relative mt-1 text-[34px] font-extrabold leading-[1.12] tracking-[-0.6px]">
        {title}
      </h1>

      {dates ? (
        <p className="relative mt-3 inline-block rounded-full border border-[#C4786F] bg-black/15 px-[18px] py-[7px] text-[13px] font-bold">
          {dates}
        </p>
      ) : null}
    </header>
  );
}

/**
 * The slimmer head the inner public screens carry — the winner list, a
 * mark list, sign-in, asking for an account. Same colour and same kolam
 * as the invitation, so nobody wonders whether they have left the site.
 */
export function PublicBar({
  title,
  sub,
  back,
  backLabel,
  children,
}: {
  title: string;
  sub?: string;
  /** Where the back arrow goes. Omitted on a top-level screen. */
  back?: string;
  backLabel?: string;
  /** A search box or chip row, sitting inside the head on the cream. */
  children?: ReactNode;
}) {
  return (
    <div className="shrink-0">
      <header className="relative overflow-hidden bg-maroon-deep px-[18px] pb-[18px] pt-3.5 text-[#FFF3DF]">
        <KolamCorner className="pointer-events-none absolute -left-7 -top-6 opacity-[0.28]" size={118} />
        <KolamCorner className="pointer-events-none absolute -right-7 -top-6 -scale-x-100 opacity-[0.28]" size={118} />

        <div className="relative flex items-center justify-between gap-2">
          {back ? (
            <Link
              href={back}
              className="-ml-1 flex min-h-[34px] items-center gap-1 rounded-btn px-1 text-[12.5px] font-bold text-gold-warm"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <path d="M15 19l-7-7 7-7" />
              </svg>
              <span className="truncate">{backLabel}</span>
            </Link>
          ) : (
            <span />
          )}
          <LanguageToggle onDark />
        </div>

        <h1 className="relative mt-2.5 text-[22px] font-extrabold leading-[1.18] tracking-[-0.3px]">
          {title}
        </h1>
        {sub ? <p className="relative mt-1 text-[12.5px] text-[#F3C9A0]">{sub}</p> : null}
      </header>

      {children ? (
        <div className="border-b border-line bg-cream px-[18px] pb-2.5 pt-2.5">{children}</div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* the way between the public screens                                  */
/* ------------------------------------------------------------------ */

export type PublicWhere = "invitation" | "results" | "signin";

/**
 * Three, side by side, on one line, always.
 *
 * `grid-cols-3` rather than a wrapping flex row: with four items and
 * Tamil labels the old bar broke onto a second line on a real phone and
 * the whole page read as unfinished. Three fit; a fourth never will.
 */
export function PublicNav({
  here,
  invitation,
  results,
  signIn,
}: {
  here: PublicWhere;
  invitation: string;
  results: string;
  signIn: string;
}) {
  const items: { key: PublicWhere; href: string; label: string; icon: ReactNode }[] = [
    {
      key: "invitation",
      href: "/",
      label: invitation,
      icon: (
        <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="2.5" />
          <path d="M3.5 7.5 12 13l8.5-5.5" />
        </svg>
      ),
    },
    {
      key: "results",
      href: "/results",
      label: results,
      icon: (
        <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" />
          <path d="M7 5.5H4.5V7a3.5 3.5 0 0 0 3 3.4M17 5.5h2.5V7a3.5 3.5 0 0 1-3 3.4" />
          <path d="M12 14v3.5M8.5 20.5h7" />
        </svg>
      ),
    },
    {
      key: "signin",
      href: "/login",
      label: signIn,
      icon: (
        <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />
        </svg>
      ),
    },
  ];

  return (
    <nav className="shrink-0 border-t border-line bg-card px-2 pb-[max(10px,env(safe-area-inset-bottom))] pt-1.5">
      <div className="grid grid-cols-3 gap-1">
        {items.map((it) => {
          const on = it.key === here;
          return (
            <Link
              key={it.key}
              href={it.href}
              aria-current={on ? "page" : undefined}
              className={`flex min-h-tap min-w-0 flex-col items-center justify-center gap-[3px] rounded-tile px-1 py-1 ${
                on ? "bg-tint text-maroon" : "text-muted"
              }`}
            >
              {it.icon}
              <span className={`w-full truncate text-center text-[10.5px] ${on ? "font-bold" : "font-semibold"}`}>
                {it.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/* ------------------------------------------------------------------ */
/* the programme                                                       */
/* ------------------------------------------------------------------ */

/**
 * One competition slot on the invitation.
 *
 * The old programme was a flat list of bordered rows, which is what made
 * the page read as old: every line the same weight, nothing to catch the
 * eye, no sense of a day moving forward. This is a rail with the time on
 * a pill and a dot on the thread, so you can see at a glance that the
 * morning is full and the afternoon is not.
 */
export function ProgrammeDay({ label }: { label: string }) {
  return (
    <div className="mb-2 mt-3.5 flex items-center gap-2.5 first:mt-0">
      <span className="rounded-full bg-maroon px-3 py-[5px] text-[11.5px] font-bold text-[#FFF3DF]">
        {label}
      </span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

export function ProgrammeItem({
  time,
  what,
  last,
}: {
  time: string | null;
  what: string;
  last: boolean;
}) {
  return (
    <div className="relative flex gap-3 pl-[7px]">
      {/* the thread, and the dot on it */}
      <span
        className={`absolute left-[11px] top-[26px] w-[1.5px] rounded-full bg-field-line ${last ? "h-0" : "bottom-0"}`}
        aria-hidden="true"
      />
      <span
        className="relative mt-[15px] h-[9px] w-[9px] flex-none rounded-full border-2 border-maroon bg-cream"
        aria-hidden="true"
      />

      <div className={`min-w-0 flex-1 pb-3 pt-2.5 ${last ? "" : ""}`}>
        {time ? (
          <span className="inline-block rounded-full bg-gold-tint px-2.5 py-[3px] font-latin text-[11.5px] font-bold tabular-nums text-[#7A5410]">
            {time}
          </span>
        ) : null}
        <p className={`text-[13.5px] font-semibold leading-[1.55] text-ink ${time ? "mt-1.5" : ""}`}>
          {what}
        </p>
      </div>
    </div>
  );
}
