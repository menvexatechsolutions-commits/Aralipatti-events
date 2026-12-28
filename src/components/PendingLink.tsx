"use client";

import Link from "next/link";
import { useLinkStatus } from "next/link";
import type { ReactNode } from "react";

/**
 * A link that says, on itself, that it has been tapped.
 *
 * The skeleton screen covers the wait once the new page starts rendering,
 * but there is a moment before that where the old screen is still on
 * show and nothing has changed. On a village phone that moment is long
 * enough to tap again. `useLinkStatus` reports the navigation the moment
 * it begins, so the card that was tapped dims and grows a spinner
 * straight away — the tap is acknowledged by the thing that was tapped.
 */
function Pending({ className = "", children }: { className?: string; children: ReactNode }) {
  const { pending } = useLinkStatus();

  return (
    <div className={`relative transition-opacity ${className} ${pending ? "opacity-60" : ""}`}>
      {children}
      {pending ? (
        <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true" className="animate-spin">
            <circle cx="12" cy="12" r="9" stroke="#C98A20" strokeWidth="2.6" opacity="0.3" />
            <path d="M21 12a9 9 0 0 0-9-9" stroke="#8E2420" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </span>
      ) : null}
    </div>
  );
}

/**
 * `className` styles the box the children actually sit in.
 *
 * `useLinkStatus` has to be read from inside the link, so there is a
 * wrapper element between the anchor and the children. Styling the
 * anchor therefore styled the wrong box: `flex` and `gap` landed a level
 * above the things meant to be laid out, which drew the hero's number on
 * top of its own heading and broke a button onto two lines. The visual
 * classes go on the wrapper; `outerClassName` is for the few things that
 * must stay on the anchor itself, such as its place in a grid.
 */
export function PendingLink({
  href,
  className = "",
  outerClassName = "",
  children,
}: {
  href: string;
  className?: string;
  outerClassName?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={`block ${outerClassName}`}>
      <Pending className={className}>{children}</Pending>
    </Link>
  );
}
