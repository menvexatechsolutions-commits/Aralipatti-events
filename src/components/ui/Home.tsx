"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { PendingLink } from "@/components/PendingLink";
import { KolamCorner, KolamBloom } from "./Kolam";
import { LanguageToggle } from "./LanguageToggle";
import { IconArrow } from "./icons";

/**
 * The home screen of a judge, an organiser and the admin.
 *
 * Every one of these people is a volunteer, not a user of apps. The
 * rules the pieces below follow all come from that:
 *
 *  - The screen says what to do before it says what exists. A menu
 *    waits for you to know what you want; `HomeTodo` does not.
 *  - One thing is larger than everything else, and it is the thing
 *    that is actually yours to do today.
 *  - Numbers are never left bare. "2/3" means nothing to somebody
 *    holding a phone in a field; "2 of 3 teams have finished" does.
 *  - A tile is a tile. Nine identical rows of text is a list to read;
 *    a grid with a coloured mark on each is a thing to recognise.
 */

/* ------------------------------------------------------------------ */
/* masthead                                                            */
/* ------------------------------------------------------------------ */

export function HomeHeader({
  crumb,
  greeting,
  name,
  role,
  event,
  dates,
  right,
}: {
  crumb: string;
  greeting: string;
  name: string;
  role: string;
  event: string;
  dates: string;
  /** Usually the days left, written out. */
  right?: ReactNode;
}) {
  const initial = name.trim().slice(0, 2) || "?";

  return (
    <header className="relative overflow-hidden bg-maroon-deep px-[18px] pb-5 pt-4 text-[#FFF3DF]">
      {/* The doorstep kolam, in the one place it cannot get in the way. */}
      <KolamCorner className="pointer-events-none absolute -left-3.5 -top-2.5 opacity-50" />
      <KolamCorner className="pointer-events-none absolute -right-3.5 -top-2.5 -scale-x-100 opacity-50" />

      <div className="relative flex items-center justify-between">
        <p className="text-[11px] font-bold uppercase tracking-[2.2px] text-gold-pale">{crumb}</p>
        <LanguageToggle onDark />
      </div>

      <div className="relative mt-3.5 flex items-center gap-[11px]">
        <div className="flex h-[46px] w-[46px] flex-none items-center justify-center rounded-[14px] bg-gradient-to-br from-gold-pale to-gold text-[16px] font-extrabold leading-none text-[#5F1714] shadow-[0_2px_0_#00000026]">
          {initial}
        </div>
        <div className="min-w-0">
          <h1 className="text-[21px] font-extrabold leading-[1.2] tracking-[-0.2px]">
            {greeting}, {name}
          </h1>
          <p className="mt-0.5 text-[12.5px] text-[#F3C9A0]">{role}</p>
        </div>
      </div>

      <div className="relative mt-3.5 flex items-center justify-between gap-3 rounded-[12px] border border-[#B5564E] bg-black/15 px-[13px] py-2.5">
        <div className="min-w-0">
          <p className="truncate text-[13.5px] font-bold text-gold-warm">{event}</p>
          <p className="mt-[3px] text-[12px] text-[#F3C9A0]">{dates}</p>
        </div>
        {right ? <div className="flex-none text-right">{right}</div> : null}
      </div>
    </header>
  );
}

/** The days-left block that usually sits at the right of the event bar. */
export function DaysLeft({ label, days, unit }: { label: string; days: number; unit: string }) {
  return (
    <p className="text-[11px] font-semibold leading-[1.3] text-[#F3C9A0]">
      {label}
      <br />
      <b className="font-latin text-[19px] font-extrabold text-[#FFF3DF]">{days}</b> {unit}
    </p>
  );
}

/* ------------------------------------------------------------------ */
/* the one thing to do                                                 */
/* ------------------------------------------------------------------ */

export function HomeTodo({
  icon,
  title,
  body,
  action,
  href,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  action: string;
  href: string;
}) {
  return (
    <section className="flex items-start gap-[11px] rounded-tile border border-[#E9C98F] bg-gradient-to-br from-[#FFF6E6] to-[#FDEBD2] p-[13px] shadow-[0_2px_8px_#C98A201A]">
      <span className="flex h-9 w-9 flex-none items-center justify-center rounded-[11px] bg-maroon text-[#FFF3DF]">
        {icon}
      </span>
      <div className="min-w-0">
        <h2 className="text-[14.5px] font-extrabold leading-[1.35]">{title}</h2>
        <p className="mt-[3px] text-[12.5px] leading-[1.5] text-[#6B5340]">{body}</p>
        <PendingLink
          href={href}
          outerClassName="mt-2.5 inline-block"
          className="flex min-h-tap items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] bg-maroon px-[14px] text-[13px] font-bold text-[#FFF3DF]"
        >
          {action}
          <IconArrow size={14} />
        </PendingLink>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* section label                                                       */
/* ------------------------------------------------------------------ */

export function HomeSection({ children }: { children: ReactNode }) {
  return (
    <div className="mb-2.5 mt-5 flex items-center gap-2.5 first:mt-0">
      <span className="whitespace-nowrap text-[12px] font-extrabold tracking-[0.6px] text-maroon">
        {children}
      </span>
      <i className="h-px flex-1 bg-gradient-to-r from-line to-transparent" />
    </div>
  );
}

export function HomeGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-[11px]">{children}</div>;
}

/* ------------------------------------------------------------------ */
/* tiles                                                               */
/* ------------------------------------------------------------------ */

const toneClass = {
  maroon: "bg-rose-pale text-maroon",
  gold: "bg-gold-tint text-gold",
  green: "bg-green-pale text-green",
  indigo: "bg-indigo-pale text-indigo",
} as const;

export type Tone = keyof typeof toneClass;

/** One square in the grid. `count` is the number; `sub` says what it means. */
export function HomeTile({
  href,
  icon,
  tone = "maroon",
  count,
  pill,
  title,
  sub,
}: {
  href: string;
  icon: ReactNode;
  tone?: Tone;
  count?: ReactNode;
  pill?: string;
  title: string;
  sub: string;
}) {
  return (
    <PendingLink
      href={href}
      className="h-full rounded-tile border border-line bg-card p-[14px] pb-[15px] shadow-[0_1px_3px_#8E24200D] active:bg-tint-warm"
    >
      <div className="flex items-start justify-between gap-2">
        <span className={`flex h-[42px] w-[42px] flex-none items-center justify-center rounded-[13px] ${toneClass[tone]}`}>
          {icon}
        </span>
        {pill ? (
          <span className="rounded-full bg-tint px-2 py-[3px] text-[10.5px] font-extrabold text-maroon">
            {pill}
          </span>
        ) : count !== undefined && count !== null ? (
          <span className="font-latin text-[24px] font-extrabold leading-none tracking-[-0.8px]">
            {count}
          </span>
        ) : null}
      </div>
      <h3 className="mt-[11px] text-[16px] font-bold leading-[1.3]">{title}</h3>
      <p className="clamp-2 mt-1 text-[12.5px] leading-[1.45] text-muted">{sub}</p>
    </PendingLink>
  );
}

/** The full-width card for the one job that is actually yours today. */
export function HomeHero({
  href,
  count,
  title,
  sub,
}: {
  href: string;
  count: ReactNode;
  title: string;
  sub: string;
}) {
  return (
    <PendingLink
      href={href}
      outerClassName="col-span-2"
      className="flex items-center gap-[13px] overflow-hidden rounded-tile bg-gradient-to-br from-maroon to-[#A02C27] p-[14px] text-[#FFF3DF] shadow-[0_3px_10px_#8E242033]"
    >
      <KolamBloom className="pointer-events-none absolute -bottom-[18px] -right-4 opacity-[0.16]" />
      <span className="flex-none rounded-[14px] border border-[#D4867E] bg-black/15 px-[14px] py-[11px] font-latin text-[34px] font-extrabold leading-none tracking-[-1.5px]">
        {count}
      </span>
      <span className="relative min-w-0">
        <span className="block text-[15.5px] font-extrabold">{title}</span>
        <span className="mt-[3px] block text-[12px] leading-[1.45] text-gold-warm">{sub}</span>
      </span>
    </PendingLink>
  );
}

/* ------------------------------------------------------------------ */
/* bottom bar                                                          */
/* ------------------------------------------------------------------ */

export type HomeNavItem = { href: string; label: string; icon: ReactNode };

/**
 * Three places, always in the same order, always at the bottom.
 *
 * The old footer was a wrapping row of pill links plus a sign-out
 * button, which on a narrow phone broke onto two lines and read as
 * clutter. Signing out is the third item here, not a button of its own.
 */
export function HomeNav({
  items,
  current,
  signOutLabel,
  onSignOut,
  busy,
}: {
  items: HomeNavItem[];
  current: string;
  signOutLabel: string;
  onSignOut: () => void;
  busy?: boolean;
}) {
  return (
    <nav className="shrink-0 border-t border-line bg-card pb-[max(10px,env(safe-area-inset-bottom))] pt-2.5">
      <div className="flex items-center justify-around">
      {items.map((item) => {
        const on = item.href === current;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={on ? "page" : undefined}
            className={`flex min-h-tap min-w-0 flex-1 flex-col items-center justify-center gap-[3px] px-1 text-[10.5px] font-bold ${
              on ? "text-maroon" : "text-muted"
            }`}
          >
            {item.icon}
            <span className="w-full truncate text-center">{item.label}</span>
          </Link>
        );
      })}
      <button
        type="button"
        onClick={onSignOut}
        disabled={busy}
        className="flex min-h-tap min-w-0 flex-1 flex-col items-center justify-center gap-[3px] px-1 text-[10.5px] font-bold text-muted disabled:opacity-50"
      >
        <IconSignOutSlot />
        <span className="w-full truncate text-center">{signOutLabel}</span>
      </button>
      </div>
    </nav>
  );
}

function IconSignOutSlot() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
    </svg>
  );
}
