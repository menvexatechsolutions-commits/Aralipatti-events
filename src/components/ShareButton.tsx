"use client";

import { useState } from "react";

/**
 * Pass the invitation on.
 *
 * An invitation that cannot be forwarded is a poster on a wall nobody
 * walks past. Before this the only way to send it to a relative in
 * Chennai was to copy the address out of the browser bar, which on a
 * village phone means it does not get sent at all.
 *
 * On a phone this opens the share sheet, so WhatsApp is one tap away.
 * Where there is no share sheet — a laptop, an older browser — it
 * copies the link instead and says so, rather than doing nothing.
 */
export function ShareButton({
  title,
  text,
  label,
  sub,
  copied: copiedLabel,
}: {
  title: string;
  text: string;
  label: string;
  sub: string;
  copied: string;
}) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = window.location.origin + "/";

    // The share sheet, when the phone has one.
    const nav = navigator as Navigator & {
      share?: (d: { title?: string; text?: string; url?: string }) => Promise<void>;
    };
    if (typeof nav.share === "function") {
      try {
        await nav.share({ title, text, url });
        return;
      } catch {
        // They closed the sheet, or it refused. Fall through to copying.
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Nothing sensible left to do; better to say nothing than to
      // throw an error at somebody reading an invitation.
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      className="flex min-h-tap w-full items-center gap-3 rounded-tile border border-field-line bg-card px-3.5 py-3 text-left active:bg-tint-warm"
    >
      <span className="flex h-9 w-9 flex-none items-center justify-center rounded-[11px] bg-green-pale">
        {copied ? (
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#2A6B45" strokeWidth="2.4" aria-hidden="true">
            <path d="M4 12.5l5 5L20 7" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#2A6B45" strokeWidth="1.9" aria-hidden="true">
            <circle cx="18" cy="5.5" r="2.8" />
            <circle cx="6" cy="12" r="2.8" />
            <circle cx="18" cy="18.5" r="2.8" />
            <path d="M8.5 10.7 15.5 7M8.5 13.3l7 3.7" />
          </svg>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13.5px] font-bold text-ink">
          {copied ? copiedLabel : label}
        </span>
        <span className="clamp-2 mt-[2px] block text-[11.5px] leading-snug text-muted">{sub}</span>
      </span>
    </button>
  );
}
