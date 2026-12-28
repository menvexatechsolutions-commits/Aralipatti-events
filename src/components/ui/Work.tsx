"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { KolamCorner } from "./Kolam";
import { LanguageToggle } from "./LanguageToggle";

/**
 * The three screens where the event is actually recorded: marking one
 * house, entering the winners of one competition, and the registration
 * desk.
 *
 * These are not read, they are worked. Outdoors, in January sun, on a
 * phone held in one hand while the other holds a clipboard or a child.
 * The rules follow from that:
 *
 *  - The thing being worked on is named at the top and stays named. A
 *    judge standing at a gate must never have to scroll up to check
 *    whose house this is.
 *  - The action that finishes the job is pinned to the bottom of the
 *    screen, inside the thumb's reach, and does not move when the list
 *    above it grows. It used to sit after the content, so on a long
 *    list the organiser scrolled to find Save.
 *  - Nothing destructive sits beside something routine.
 */

/* ------------------------------------------------------------------ */

export function WorkHeader({
  back,
  backLabel,
  crumb,
  title,
  sub,
  chip,
  extra,
}: {
  back: string;
  backLabel: string;
  /** What kind of thing this is — "Judging" , "Winners", "Registration". */
  crumb: string;
  /** The thing itself: the house, the competition. */
  title: string;
  sub?: string | null;
  /** A state the person must notice, e.g. already sent. */
  chip?: ReactNode;
  /** A second way on, e.g. from winners to the registered list. */
  extra?: ReactNode;
}) {
  return (
    <header className="relative shrink-0 overflow-hidden bg-maroon-deep px-[18px] pb-[18px] pt-3 text-[#FFF3DF]">
      <KolamCorner className="pointer-events-none absolute -left-7 -top-6 opacity-[0.26]" size={118} />
      <KolamCorner className="pointer-events-none absolute -right-7 -top-6 -scale-x-100 opacity-[0.26]" size={118} />

      <div className="relative flex items-center justify-between gap-2">
        <Link
          href={back}
          className="-ml-1 flex min-h-[36px] items-center gap-1 rounded-btn px-1 text-[12.5px] font-bold text-gold-warm"
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <path d="M15 19l-7-7 7-7" />
          </svg>
          <span className="truncate">{backLabel}</span>
        </Link>
        <LanguageToggle onDark />
      </div>

      <p className="relative mt-1.5 text-[11px] font-semibold tracking-[0.6px] text-gold-pale">
        {crumb}
      </p>
      <h1 className="relative mt-[3px] text-[21px] font-extrabold leading-[1.2] tracking-[-0.3px]">
        {title}
      </h1>
      {sub ? <p className="relative mt-[3px] text-[12.5px] text-[#F3C9A0]">{sub}</p> : null}

      {chip || extra ? (
        <div className="relative mt-2.5 flex flex-wrap items-center gap-2">
          {chip}
          {extra}
        </div>
      ) : null}
    </header>
  );
}

/**
 * A second way on, worn in the header: from the winner sheet to the
 * registered list and back. An organiser at the pitch should not have to
 * go home and come back to see who is playing.
 */
export function HeaderLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#C4786F] bg-black/15 px-3 text-[11.5px] font-bold text-gold-warm"
    >
      {children}
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
        <path d="M9 6l6 6-6 6" />
      </svg>
    </Link>
  );
}

/** A state worn in the header, so it cannot be scrolled away from. */
export function HeaderChip({
  tone = "quiet",
  children,
}: {
  tone?: "quiet" | "done" | "waiting";
  children: ReactNode;
}) {
  const look = {
    quiet: "bg-black/20 text-[#F3C9A0]",
    done: "bg-[#E3F0E7] text-[#27603F]",
    waiting: "bg-[#FBE9D0] text-[#8A5A10]",
  }[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-[6px] text-[11.5px] font-bold ${look}`}>
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */

/**
 * The body between the header and the pinned action bar. Scrolls on its
 * own so the bar below it never moves.
 */
export function WorkBody({ children }: { children: ReactNode }) {
  return (
    <div className="grain min-h-0 flex-1 overflow-y-auto px-[18px] pb-4 pt-3.5">{children}</div>
  );
}

/**
 * The action that finishes the job, pinned where the thumb already is.
 * `note` is the one line of explanation that used to sit under the
 * button and get scrolled past.
 */
export function WorkAction({ note, children }: { note?: ReactNode; children: ReactNode }) {
  return (
    <div className="shrink-0 border-t border-line bg-card px-[18px] pb-[max(12px,env(safe-area-inset-bottom))] pt-3">
      {children}
      {note ? (
        <p className="mt-2 text-center text-[11px] leading-snug text-muted">{note}</p>
      ) : null}
    </div>
  );
}
