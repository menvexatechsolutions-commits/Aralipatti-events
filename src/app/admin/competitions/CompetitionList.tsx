"use client";

import Link from "next/link";
import { useState } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { AdminShell } from "@/components/AdminShell";
import { Card, StatusChip } from "@/components/ui";
import type { CategoryRow, CompetitionRow, PersonRow } from "@/lib/db/competitions";
import { categoryLabel } from "./labels";

export function CompetitionList({
  competitions,
  categories,
  organisers,
}: {
  competitions: CompetitionRow[];
  categories: CategoryRow[];
  organisers: PersonRow[];
}) {
  const { t, lang } = useLang();
  const [filter, setFilter] = useState<"all" | "kids" | "men" | "women" | "open">("all");

  const byId = new Map(categories.map((c) => [c.id, c]));
  const organiserById = new Map(organisers.map((p) => [p.id, p]));

  const shown = competitions.filter((c) => {
    if (filter === "all") return true;
    return byId.get(c.category_id)?.kind === filter;
  });

  // Grouped by category so the list reads the way the day runs, rather than
  // as one long alphabetical column.
  const groups = categories
    .map((category) => ({ category, items: shown.filter((c) => c.category_id === category.id) }))
    .filter((g) => g.items.length > 0);

  const chips: { key: typeof filter; label: string }[] = [
    { key: "all", label: lang === "ta" ? "அனைத்தும்" : "All" },
    { key: "kids", label: t.categories.kids },
    { key: "men", label: t.categories.men },
    { key: "women", label: t.categories.women },
    { key: "open", label: t.categories.open },
  ];

  return (
    <AdminShell
      title={t.admin.competitions}
      back="/admin"
      action={
        <Link
          href="/admin/competitions/new"
          className="rounded-full bg-gold px-3 py-1.5 text-[12px] font-bold text-[#3A2408]"
        >
          + {t.admin.add}
        </Link>
      }
    >
      <div className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4">
        {chips.map((chip) => (
          <button
            key={chip.key}
            type="button"
            onClick={() => setFilter(chip.key)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-[12px] font-semibold ${
              filter === chip.key
                ? "border-maroon bg-maroon text-cream"
                : "border-line bg-card text-[#5C4A3E]"
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {groups.length === 0 ? (
        <Card><p className="text-[13px] text-muted">{t.admin.empty}</p></Card>
      ) : (
        <div className="flex flex-col gap-4">
          {groups.map(({ category, items }) => (
            <div key={category.id}>
              <p className="mb-1.5 text-[11.5px] font-semibold uppercase tracking-wide text-muted">
                {categoryLabel(category, lang)}
              </p>
              <div className="flex flex-col gap-2">
                {items.map((c) => {
                  const organiser = c.organiser_id ? organiserById.get(c.organiser_id) : null;
                  return (
                    <Link key={c.id} href={`/admin/competitions/${c.id}`} className="block">
                      <Card>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-[14.5px] font-bold">
                              {lang === "ta" ? c.name_ta : c.name_en}
                            </p>
                            <p className="mt-0.5 text-[11.5px] text-muted">
                              {c.max_prize_places} · {c.big_prize_places}
                              {c.participation_gift ? " · 🎁" : ""}
                            </p>
                          </div>
                          <StatusChip tone={organiser ? "done" : "waiting"}>
                            {organiser ? organiser.full_name : t.admin.noOrganiser}
                          </StatusChip>
                        </div>
                      </Card>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminShell>
  );
}
