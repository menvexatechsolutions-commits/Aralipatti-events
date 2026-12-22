"use client";

import { useLang } from "@/i18n/LanguageProvider";
import { Card, LanguageToggle, StatusChip } from "@/components/ui";
import { RoleNav } from "@/components/RoleNav";
import { HOME } from "@/lib/auth/roles";

export function AccountView({ name, phone, role }: { name: string; phone: string; role: string }) {
  const { t } = useLang();

  // Back to their own work, whatever their role is — an account screen
  // with only a sign-out button is a dead end.
  const home = HOME[role as keyof typeof HOME] ?? "/";

  const roleLabel =
    role === "admin" ? t.auth.admin : role === "judge" ? t.auth.judge : role === "organiser" ? t.auth.organiser : role;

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

        <RoleNav home={home} />
      </div>
    </main>
  );
}
