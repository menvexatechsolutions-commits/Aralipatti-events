"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { KolamRule, LanguageToggle } from "@/components/ui";

/**
 * Everything around the form. Separate from the form so the page itself can
 * stay a server component and check the session before rendering anything.
 */
export function LoginChrome({ children }: { children: ReactNode }) {
  const { t } = useLang();

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col bg-cream text-ink">
      <div className="flex justify-end px-4 pt-3.5">
        <LanguageToggle />
      </div>

      <div className="flex flex-1 flex-col justify-center px-[22px] pb-8">
        <KolamRule className="mx-auto mb-3.5 block" />

        <h1 className="text-center text-[22px] font-bold">{t.auth.title}</h1>
        <p className="mt-2 whitespace-pre-line text-center text-[12.5px] leading-[1.6] text-muted">
          {t.auth.sub}
        </p>

        <div className="mt-6 rounded-[16px] border border-line bg-card p-4 pt-[18px]">{children}</div>

        <div className="mt-[18px] flex flex-col gap-2">
          <p className="text-center text-[11.5px] text-muted">{t.auth.roles}</p>
          <div className="flex justify-center gap-[7px]">
            {[t.auth.organiser, t.auth.judge, t.auth.admin].map((role) => (
              <span key={role} className="rounded-full bg-tint px-[11px] py-[5px] text-[11px] text-[#5C4A3E]">
                {role}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="px-[22px] pb-[22px] text-center">
        <Link href="/" className="text-[12.5px] font-semibold text-maroon">
          {t.auth.toPublic} →
        </Link>
      </div>
    </main>
  );
}
