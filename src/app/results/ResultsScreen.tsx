"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AppShell, Card, LanguageToggle, PlaceBadge, StatusChip } from "@/components/ui";
import { useLang } from "@/i18n/LanguageProvider";

export type Winner = { position: number; name: string; father: string | null };

export type CompetitionBlock = {
  id: string;
  nameTa: string;
  nameEn: string;
  categoryId: string;
  categoryTa: string;
  categoryEn: string;
  judged: boolean;
  bigPlaces: number;
  prizePlaces: number;
  gift: boolean;
  winners: Winner[];
};

function fill(s: string, vars: Record<string, string | number>) {
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}

export default function ResultsScreen({
  blocks,
  categories,
}: {
  blocks: CompetitionBlock[];
  categories: { id: string; ta: string; en: string }[];
}) {
  const { t, lang } = useLang();
  const en = lang === "en";
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<string | null>(null);

  // Only categories that actually have a published result get a chip —
  // a filter that leads to an empty page is just a dead end.
  const live = useMemo(() => {
    const ids = new Set(blocks.map((b) => b.categoryId));
    return categories.filter((c) => ids.has(c.id));
  }, [blocks, categories]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return blocks
      .filter((b) => (cat ? b.categoryId === cat : true))
      .map((b) =>
        q
          ? {
              ...b,
              winners: b.winners.filter(
                (w) =>
                  w.name.toLowerCase().includes(q) ||
                  (w.father ?? "").toLowerCase().includes(q),
              ),
            }
          : b,
      )
      .filter((b) => b.winners.length > 0);
  }, [blocks, cat, query]);

  return (
    <AppShell>
      <div className="shrink-0 border-b border-[#EEDFC8] px-4 pb-2.5 pt-4">
        <div className="flex items-start justify-between gap-2.5">
          <div>
            <h1 className="text-[18px] font-bold tracking-[-0.2px]">{t.results.title}</h1>
            <p className="mt-[3px] text-[11.5px] text-muted">{t.results.sub}</p>
          </div>
          <LanguageToggle />
        </div>

        <div className="relative mt-3">
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="#8A7868"
            strokeWidth="2"
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.results.search}
            aria-label={t.results.search}
            className="h-11 w-full rounded-field border border-field-line bg-field pl-9 pr-3 text-[13.5px] outline-none focus:border-maroon"
          />
        </div>

        {live.length > 1 ? (
          <div className="mt-2.5 flex gap-[7px] overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <Chip on={cat === null} onClick={() => setCat(null)}>
              {t.results.all}
            </Chip>
            {live.map((c) => (
              <Chip key={c.id} on={cat === c.id} onClick={() => setCat(c.id)}>
                {en ? c.en : c.ta}
              </Chip>
            ))}
          </div>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-3">
        {blocks.length === 0 ? (
          <Card tone="warm">
            <h2 className="text-[14px] font-bold">{t.results.none}</h2>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#4A3B32]">
              {t.results.noneSub}
            </p>
          </Card>
        ) : shown.length === 0 ? (
          <Card>
            <p className="text-[13px] text-muted">{t.results.noMatch}</p>
          </Card>
        ) : (
          <>
            <div className="mb-2.5 flex items-baseline justify-between">
              <h2 className="text-[13.5px] font-bold">{t.results.title}</h2>
              <span className="text-[11px] text-muted">
                {fill(t.results.count, { n: shown.length })}
              </span>
            </div>

            <div className="flex flex-col gap-[11px]">
              {shown.map((b) => (
                <Card key={b.id}>
                  <h3 className="text-[14.5px] font-bold">{en ? b.nameEn : b.nameTa}</h3>
                  <p className="mt-[3px] text-[11.5px] text-muted">
                    {en ? b.categoryEn : b.categoryTa}
                  </p>

                  {b.gift ? (
                    <div className="mt-2">
                      <StatusChip tone="quiet">{t.results.gift}</StatusChip>
                    </div>
                  ) : null}

                  <div className="mt-1.5">
                    {/* A judged block carries every house that was
                        marked. The card shows the prize places; the rest
                        are one tap away, on a page built for a long
                        list. (D75) */}
                    {(b.judged ? b.winners.filter((w) => w.position <= b.prizePlaces) : b.winners).map((w) => (
                      <div
                        key={w.position}
                        className="flex items-center gap-2.5 border-b border-[#F3E9D8] py-[9px] last:border-b-0"
                      >
                        <PlaceBadge place={w.position} motivational={w.position > b.bigPlaces} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13.5px] font-semibold">{w.name}</p>
                          {w.father ? (
                            <p className="truncate text-[11px] text-muted">{w.father}</p>
                          ) : null}
                        </div>
                        {w.position > b.bigPlaces ? (
                          <StatusChip tone="quiet">{t.results.motivational}</StatusChip>
                        ) : null}
                      </div>
                    ))}
                  </div>

                  {b.judged ? (
                    <Link
                      href={`/results/${b.id}`}
                      className="mt-2.5 block border-t border-[#F3E9D8] pt-2.5 text-[12.5px] font-bold text-maroon"
                    >
                      {b.winners.length > b.prizePlaces
                        ? `${t.results.marks} (${b.winners.length}) →`
                        : `${t.results.marks} →`}
                    </Link>
                  ) : null}
                </Card>
              ))}
            </div>
          </>
        )}

        <Link
          href="/"
          className="mt-4 block text-center text-[12px] font-semibold text-maroon"
        >
          {t.results.invitation}
        </Link>

        <Link
          href="/login"
          className="mt-2.5 flex h-11 items-center justify-center rounded-btn border border-field-line bg-white text-[12.5px] font-bold text-maroon"
        >
          {t.results.signIn}
        </Link>
      </div>
    </AppShell>
  );
}

function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`flex-none rounded-full border px-[13px] py-[7px] text-[12.5px] ${
        on
          ? "border-maroon bg-maroon font-semibold text-[#FFF8EC]"
          : "border-field-line bg-white text-[#4A3B32]"
      }`}
    >
      {children}
    </button>
  );
}
