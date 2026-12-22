"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { LanguageToggle } from "@/components/ui";

/** Header, back link and cream page body. Shared by every admin screen. */
export function AdminShell({
  title,
  back,
  action,
  children,
}: {
  title: string;
  back?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useLang();

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col bg-cream text-ink">
      <header className="bg-maroon-deep px-4 py-3 text-cream">
        <div className="flex items-center justify-between">
          <p className="text-[12px] opacity-80">{t.app.name}</p>
          <LanguageToggle onDark />
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-3">
          <h1 className="text-[17px] font-bold">{title}</h1>
          {action}
        </div>
        {back ? (
          <Link href={back} className="mt-1.5 inline-block text-[12px] text-cream/80 underline">
            ← {t.admin.back}
          </Link>
        ) : null}
      </header>

      <div className="flex-1 p-4">{children}</div>
    </main>
  );
}
