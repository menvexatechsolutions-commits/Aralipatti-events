"use client";

import Link from "next/link";
import { useState } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { Card, GhostButton, LanguageToggle, StatusChip } from "@/components/ui";
import type { CategoryRow } from "@/lib/db/competitions";
import { categoryLabel } from "@/app/admin/competitions/labels";

/** The two kinds that are registered before the game (D3). */
const NEEDS_REGISTRATION = new Set(["team", "registered_individual"]);

type Comp = {
  id: string;
  category_id: string;
  name_ta: string;
  name_en: string;
  max_prize_places: number;
  status: string;
  type: string;
};

export function OrganiserHome({
  name,
  competitions,
  categories,
  results,
}: {
  name: string;
  competitions: Comp[];
  categories: CategoryRow[];
  results: { competition_id: string; status: string }[];
}) {
  const { t, lang } = useLang();
  const [busy, setBusy] = useState(false);

  const categoryById = new Map(categories.map((c) => [c.id, c]));

  function stateOf(id: string) {
    const mine = results.filter((r) => r.competition_id === id);
    if (mine.length === 0) return { tone: "quiet" as const, label: t.entry.notStarted };
    if (mine.some((r) => r.status === "published")) return { tone: "done" as const, label: t.entry.published };
    if (mine.some((r) => r.status === "pending_approval")) {
      return { tone: "pending" as const, label: t.entry.waitingApproval };
    }
    return { tone: "waiting" as const, label: t.entry.draft };
  }

  async function signOut() {
    setBusy(true);
    await fetch("/api/auth/sign-out", { method: "POST" });
    window.location.assign("/login");
  }

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col bg-cream text-ink">
      <header className="bg-maroon-deep px-4 py-3 text-cream">
        <div className="flex items-center justify-between">
          <p className="text-[12px] opacity-80">{t.app.name}</p>
          <LanguageToggle onDark />
        </div>
        <h1 className="mt-1.5 text-[17px] font-bold">{t.entry.myCompetitions}</h1>
        <p className="text-[12px] opacity-80">{name}</p>
      </header>

      <div className="flex-1 p-4">
        {competitions.length === 0 ? (
          <Card><p className="text-[13px] leading-relaxed text-muted">{t.entry.noneAssigned}</p></Card>
        ) : (
          <div className="flex flex-col gap-2">
            {competitions.map((c) => {
              const state = stateOf(c.id);
              const category = categoryById.get(c.category_id);
              return (
                <Card key={c.id}>
                  <Link href={`/organiser/${c.id}`} className="block">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-[15px] font-bold">
                          {lang === "ta" ? c.name_ta : c.name_en}
                        </p>
                        <p className="mt-0.5 text-[11.5px] text-muted">
                          {category ? categoryLabel(category, lang) : ""}
                        </p>
                      </div>
                      <StatusChip tone={state.tone}>{state.label}</StatusChip>
                    </div>
                  </Link>

                  {/* Registration is a different job from entering winners,
                      and usually a different day, so it gets its own way in
                      rather than hiding inside the winner screen. */}
                  {NEEDS_REGISTRATION.has(c.type) ? (
                    <Link
                      href={`/register/${c.id}`}
                      className="mt-2.5 block border-t border-[#F3E9D8] pt-2.5 text-[12.5px] font-bold text-maroon"
                    >
                      {t.reg.title} →
                    </Link>
                  ) : null}
                </Card>
              );
            })}
          </div>
        )}

        <div className="mt-5">
          <GhostButton onClick={signOut} disabled={busy} className="w-full">
            {t.auth.signOut}
          </GhostButton>
        </div>
      </div>
    </main>
  );
}
