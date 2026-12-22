"use client";

import Link from "next/link";
import { AppShell, Card, KolamRule, LanguageToggle, ScreenBody } from "@/components/ui";
import { useLang } from "@/i18n/LanguageProvider";

export default function HomePage() {
  const { t } = useLang();

  return (
    <AppShell>
      <header className="shrink-0 bg-maroon-deep px-5 pb-6 pt-4 text-center text-[#FFF3DF]">
        <div className="flex justify-end">
          <LanguageToggle onDark />
        </div>
        <KolamRule className="mx-auto mt-1 block" stroke="#E7B65C" />
        <p className="mt-3 text-[15px] font-semibold text-[#F6D7A8]">{t.app.place}</p>
        <h1 className="mt-1 text-[32px] font-bold leading-tight tracking-tight">{t.app.name}</h1>
        <p className="mt-2 inline-block rounded-full border border-[#C4786F] px-4 py-1.5 text-[13px] font-semibold">
          {t.app.dates}
        </p>
      </header>

      <ScreenBody>
        <Card tone="warm">
          <h2 className="text-[14.5px] font-bold">{t.shell.building}</h2>
          <p className="mt-2 text-[12.5px] leading-relaxed text-[#4A3B32]">{t.shell.buildingBody}</p>
        </Card>

        <Link href="/kit" className="text-[12.5px] font-bold text-maroon hover:text-maroon-dark">
          {t.shell.kit} →
        </Link>
      </ScreenBody>
    </AppShell>
  );
}
