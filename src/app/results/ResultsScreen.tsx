"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AppShell, Card, PublicBar, PublicNav } from "@/components/ui";
import { useLang } from "@/i18n/LanguageProvider";

export type Winner = { position: number; name: string; nameTa?: string | null; father: string | null };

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

import { fill } from "@/i18n/fill";
import { pickName } from "@/lib/tamil";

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
                  (w.nameTa ?? "").toLowerCase().includes(q) ||
                  (w.father ?? "").toLowerCase().includes(q),
              ),
            }
          : b,
      )
      .filter((b) => b.winners.length > 0);
  }, [blocks, cat, query]);

  return (
    <AppShell fixed>
      <PublicBar title={t.results.title} sub={t.results.sub}>
        <div className="relative">
          <svg
            viewBox="0 0 24 24"
            width="17"
            height="17"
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
            className="h-12 w-full rounded-field border border-field-line bg-field pl-10 pr-3 text-[14px] outline-none focus:border-maroon"
          />
        </div>

        {live.length > 1 ? (
          <div className="no-scrollbar mt-2.5 flex gap-[7px] overflow-x-auto pb-0.5">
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
      </PublicBar>

      <div className="grain min-h-0 flex-1 overflow-y-auto px-[18px] pb-4 pt-3">
        {blocks.length === 0 ? (
          <Card tone="warm" className="mt-2 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-white">
              <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#8E2420" strokeWidth="1.7" aria-hidden="true">
                <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" />
                <path d="M7 5.5H4.5V7a3.5 3.5 0 0 0 3 3.4M17 5.5h2.5V7a3.5 3.5 0 0 1-3 3.4" />
                <path d="M12 14v3.5M8.5 20.5h7" />
              </svg>
            </span>
            <h2 className="mt-2.5 text-[15px] font-extrabold">{t.results.none}</h2>
            <p className="mx-auto mt-1.5 max-w-[17rem] text-[12.5px] leading-relaxed text-[#4A3B32]">
              {t.results.noneSub}
            </p>
          </Card>
        ) : shown.length === 0 ? (
          <Card className="mt-2">
            <p className="text-center text-[13px] text-muted">{t.results.noMatch}</p>
          </Card>
        ) : (
          <>
            <div className="mb-2.5 flex items-baseline justify-between gap-2">
              <h2 className="text-[13px] font-bold text-muted">{t.pub.winnersSoFar}</h2>
              <span className="text-[11.5px] text-muted">
                {fill(t.results.count, { n: shown.length })}
              </span>
            </div>

            <div className="flex flex-col gap-3">
              {shown.map((b) => {
                const rows = b.judged
                  ? b.winners.filter((w) => w.position <= b.prizePlaces)
                  : b.winners;
                return (
                  <Card key={b.id} className="overflow-hidden p-0">
                    <div className="flex items-start gap-2.5 border-b border-line-soft bg-tint-warm px-3.5 py-3">
                      <span className="mt-[3px] flex h-[30px] w-[30px] flex-none items-center justify-center rounded-[10px] bg-maroon text-[#FFF3DF]">
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                          <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" />
                          <path d="M12 14v3.5M8.5 20.5h7" />
                        </svg>
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-[15px] font-extrabold leading-snug">
                          {en ? b.nameEn : b.nameTa}
                        </h3>
                        <p className="mt-[3px] text-[11.5px] text-muted">
                          {en ? b.categoryEn : b.categoryTa}
                        </p>
                      </div>
                    </div>

                    <div className="px-3.5 pb-1 pt-1">
                      {rows.map((w, i) => {
                        // One line where the big prizes stop, instead of
                        // the same chip repeated on every row below it.
                        const cutHere =
                          w.position > b.bigPlaces &&
                          (rows[i - 1]?.position ?? 0) <= b.bigPlaces;
                        return (
                          <div key={w.position}>
                            {cutHere ? (
                              <div className="flex items-center gap-2 py-1.5">
                                <span className="h-px flex-1 bg-field-line" />
                                <span className="text-[10px] font-bold uppercase tracking-[0.4px] text-muted">
                                  {t.results.motivational}
                                </span>
                                <span className="h-px flex-1 bg-field-line" />
                              </div>
                            ) : null}
                            <div className="flex items-center gap-3 border-b border-line-soft py-[11px] last:border-b-0">
                              <Place place={w.position} quiet={w.position > b.bigPlaces} />
                              <div className="min-w-0 flex-1">
                                <p className="text-[14.5px] font-bold leading-snug">{pickName(lang, w.name, w.nameTa)}</p>
                                {w.father ? (
                                  <p className="mt-[1px] truncate text-[11.5px] text-muted">{w.father}</p>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {b.gift ? (
                      <p className="border-t border-line-soft bg-tint-warm px-3.5 py-2 text-[11.5px] text-[#5C4A3E]">
                        {t.results.gift}
                      </p>
                    ) : null}

                    {b.judged ? (
                      <Link
                        href={`/results/${b.id}`}
                        className="flex min-h-tap items-center justify-between gap-2 border-t border-line-soft px-3.5 text-[13px] font-bold text-maroon active:bg-tint-warm"
                      >
                        <span className="truncate">
                          {b.winners.length > b.prizePlaces
                            ? `${t.results.marks} (${b.winners.length})`
                            : t.results.marks}
                        </span>
                        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true" className="flex-none">
                          <path d="M9 6l6 6-6 6" />
                        </svg>
                      </Link>
                    ) : null}
                  </Card>
                );
              })}
            </div>
          </>
        )}
      </div>

      <PublicNav
        here="results"
        invitation={t.pub.invitation}
        results={t.pub.results}
      />
    </AppShell>
  );
}

/**
 * The place marker.
 *
 * Bigger than the old 22px dot, because on the winner list the place is
 * the thing people are looking for, and because gold, silver and bronze
 * at that size read as colours rather than as medals.
 */
function Place({ place, quiet }: { place: number; quiet: boolean }) {
  const look = quiet
    ? "bg-quiet text-[#6B584B] ring-transparent"
    : place === 1
      ? "bg-gold-soft text-[#4A3208] ring-[#F0D79A]"
      : place === 2
        ? "bg-silver text-[#3A352D] ring-[#E8E3DA]"
        : place === 3
          ? "bg-bronze text-[#4A2D17] ring-[#E8C8AC]"
          : "bg-quiet text-[#6B584B] ring-transparent";

  return (
    <span
      className={`flex h-[34px] w-[34px] flex-none items-center justify-center rounded-full font-latin text-[15px] font-extrabold ring-4 ${look}`}
    >
      {place}
    </span>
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
