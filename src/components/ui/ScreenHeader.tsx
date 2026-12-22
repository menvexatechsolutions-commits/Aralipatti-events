"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { LanguageToggle } from "./LanguageToggle";

export function ScreenHeader({
  title,
  subtitle,
  backHref,
  badge,
}: {
  title: string;
  subtitle?: string;
  backHref?: string;
  badge?: ReactNode;
}) {
  const { t } = useLang();

  return (
    <header className="shrink-0 border-b border-line px-4 pb-3 pt-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          {backHref ? (
            <Link
              href={backHref}
              aria-label={t.common.back}
              className="mt-0.5 shrink-0 text-maroon hover:text-maroon-dark"
            >
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </Link>
          ) : null}
          <div className="min-w-0">
            <h1 className="truncate text-[17px] font-bold leading-snug">{title}</h1>
            {subtitle ? <p className="mt-0.5 text-[11.5px] text-muted">{subtitle}</p> : null}
            {badge ? <div className="mt-1.5">{badge}</div> : null}
          </div>
        </div>
        <LanguageToggle />
      </div>
    </header>
  );
}
