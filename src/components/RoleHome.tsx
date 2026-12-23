"use client";

import { useState } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { Card, GhostButton, LanguageToggle, StatusChip } from "@/components/ui";

/**
 * The shell each role lands on. Deliberately almost empty: what goes inside
 * is Phases 2 to 4. What matters today is that each role lands here and
 * nowhere else.
 */
export function RoleHome({
  name,
  phone,
  role,
  comingSoon,
}: {
  name: string;
  phone: string;
  role: "admin" | "organiser" | "judge";
  comingSoon: string;
}) {
  const { t } = useLang();
  const [busy, setBusy] = useState(false);

  const roleLabel = role === "admin" ? t.auth.admin : role === "judge" ? t.auth.judge : t.auth.organiser;

  async function signOut() {
    setBusy(true);
    await fetch("/api/auth/sign-out", { method: "POST" });
    window.location.assign("/login");
  }

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col bg-cream text-ink">
      <header className="flex items-center justify-between bg-maroon-deep px-4 py-3.5 text-cream">
        <p className="text-[14px] font-bold">{t.app.name}</p>
        <LanguageToggle onDark />
      </header>

      <div className="flex-1 p-4">
        <Card>
          <p className="text-[11px] uppercase tracking-wide text-muted">{t.auth.signedInAs}</p>
          <p className="mt-1.5 text-[18px] font-bold">{name}</p>
          <p className="mt-0.5 text-[13px] text-muted">+91 {phone}</p>
          <div className="mt-3">
            <StatusChip tone="done">{roleLabel}</StatusChip>
          </div>
        </Card>

        <Card tone="warm" className="mt-4">
          <p className="text-[13px] leading-relaxed text-[#5C4A3E]">{comingSoon}</p>
        </Card>

        <div className="mt-4">
          <GhostButton onClick={signOut} busy={busy} disabled={busy} className="w-full">
            {t.auth.signOut}
          </GhostButton>
        </div>
      </div>
    </main>
  );
}
