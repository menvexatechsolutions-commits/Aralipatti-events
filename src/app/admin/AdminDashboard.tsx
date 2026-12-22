"use client";

import Link from "next/link";
import { useState } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { AdminShell } from "@/components/AdminShell";
import { Card, GhostButton, StatusChip } from "@/components/ui";

export function AdminDashboard({
  name,
  counts,
}: {
  name: string;
  counts: { competitions: number; unassigned: number; people: number; houses: number;
    teamsDone: number; waiting: number };
}) {
  const { t } = useLang();
  const [busy, setBusy] = useState(false);

  const tiles = [
    { href: "/admin/approvals", title: t.entry.queue, sub: t.entry.waitingApproval, count: counts.waiting },
    { href: "/admin/competitions", title: t.admin.competitions, sub: t.admin.competitionsSub, count: counts.competitions },
    { href: "/admin/people", title: t.admin.people, sub: t.admin.peopleSub, count: counts.people },
    { href: "/admin/houses", title: t.admin.houses, sub: t.admin.housesSub, count: counts.houses },
    { href: "/admin/rangoli", title: t.rangoli.title, sub: t.rangoli.progress, count: counts.teamsDone },
    { href: "/admin/share", title: t.share.title, sub: t.share.sub, count: null },
  ];

  async function signOut() {
    setBusy(true);
    await fetch("/api/auth/sign-out", { method: "POST" });
    window.location.assign("/login");
  }

  return (
    <AdminShell title={t.admin.dash}>
      <p className="mb-3 text-[13px] text-muted">{name}</p>

      {counts.unassigned > 0 ? (
        <Card tone="warm" className="mb-3">
          <p className="text-[12.5px] leading-relaxed text-[#5C4A3E]">
            {counts.unassigned} {counts.unassigned === 1 ? "competition has" : "competitions have"}{" "}
            no organiser yet.
          </p>
        </Card>
      ) : null}

      <div className="flex flex-col gap-3">
        {tiles.map((tile) => (
          <Link key={tile.href} href={tile.href} className="block">
            <Card>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[15px] font-bold">{tile.title}</p>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{tile.sub}</p>
                </div>
                <StatusChip tone="quiet">{tile.count}</StatusChip>
              </div>
            </Card>
          </Link>
        ))}
      </div>

      <div className="mt-5">
        <GhostButton onClick={signOut} disabled={busy} className="w-full">
          {t.auth.signOut}
        </GhostButton>
      </div>
    </AdminShell>
  );
}
