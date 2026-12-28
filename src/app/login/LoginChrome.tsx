"use client";

import type { ReactNode } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { AppShell, KolamRule, PublicBar, PublicNav } from "@/components/ui";

/**
 * Everything around the form. Separate from the form so the page itself can
 * stay a server component and check the session before rendering anything.
 *
 * It wears the same maroon masthead as the invitation and the winner
 * list. An organiser arriving at seven in the morning, who has opened
 * this app twice in their life, should be able to see at a glance that
 * they are in the right place.
 */
export function LoginChrome({ children }: { children: ReactNode }) {
  const { t } = useLang();

  return (
    <AppShell fixed>
      <PublicBar title={t.auth.title} />

      <div className="grain min-h-0 flex-1 overflow-y-auto px-[18px] pb-5 pt-4">
        <p className="whitespace-pre-line text-center text-[12.5px] leading-[1.7] text-muted">
          {t.auth.sub}
        </p>

        <KolamRule className="mx-auto my-3 block" />

        <div className="rounded-tile border border-line bg-card p-4 pt-[18px] shadow-[0_2px_8px_#8E24200F]">
          {children}
        </div>

        <div className="mt-4 flex flex-col items-center gap-2">
          <p className="text-[11.5px] text-muted">{t.auth.roles}</p>
          <div className="flex flex-wrap justify-center gap-[7px]">
            {[t.auth.organiser, t.auth.judge, t.auth.admin].map((role) => (
              <span
                key={role}
                className="rounded-full bg-tint px-3 py-[6px] text-[11.5px] font-semibold text-[#5C4A3E]"
              >
                {role}
              </span>
            ))}
          </div>
        </div>
      </div>

      <PublicNav
        here="signin"
        invitation={t.pub.invitation}
        results={t.pub.results}
        signIn={t.pub.signIn}
      />
    </AppShell>
  );
}
