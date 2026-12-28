"use client";

import Link from "next/link";
import { AppShell, Card, LanguageToggle, PlaceBadge, StatusChip } from "@/components/ui";
import { useLang } from "@/i18n/LanguageProvider";

export type MarkRow = {
  position: number;
  name: string;
  /** The average this place was published with. */
  average: number | null;
};

function fill(s: string, vars: Record<string, string | number>) {
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}

export default function MarksScreen({
  nameTa,
  nameEn,
  rows,
  bigPlaces,
  prizePlaces,
}: {
  nameTa: string;
  nameEn: string;
  rows: MarkRow[];
  /** Places taking a big prize. */
  bigPlaces: number;
  /** Places taking a prize at all; everyone below takes the small gift. */
  prizePlaces: number;
}) {
  const { t, lang } = useLang();
  const en = lang === "en";

  return (
    <AppShell>
      <div className="shrink-0 border-b border-[#EEDFC8] px-4 pb-2.5 pt-4">
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0">
            <Link href="/results" className="text-[12px] font-semibold text-maroon">
              ← {t.results.back}
            </Link>
            <h1 className="mt-1 truncate text-[18px] font-bold tracking-[-0.2px]">
              {en ? nameEn : nameTa}
            </h1>
          </div>
          <LanguageToggle />
        </div>
        <p className="mt-1 text-[11.5px] text-muted">
          {fill(t.results.allHouses, { n: rows.length })}
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-3">
        <Card>
          {rows.map((r, i) => {
            // One line across the list, where the prizes stop. Below it
            // is everyone who made a kolam and takes the small gift.
            const cutHere = r.position > prizePlaces && (rows[i - 1]?.position ?? 0) <= prizePlaces;
            return (
              <div key={r.position}>
                {cutHere ? (
                  <div className="my-2 flex items-center gap-2">
                    <span className="h-px flex-1 bg-[#E2CFB2]" />
                    <span className="text-[10px] font-bold uppercase tracking-[0.6px] text-muted">
                      {t.results.cutLine}
                    </span>
                    <span className="h-px flex-1 bg-[#E2CFB2]" />
                  </div>
                ) : null}

                <div className="flex items-center gap-2.5 border-b border-[#F3E9D8] py-[9px] last:border-b-0">
                  <PlaceBadge place={r.position} motivational={r.position > bigPlaces} />
                  <p className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">{r.name}</p>
                  {r.position > prizePlaces ? (
                    <StatusChip tone="quiet">{t.results.gift}</StatusChip>
                  ) : null}
                  {r.average !== null ? (
                    <span className="shrink-0 text-[13px] font-bold tabular-nums text-maroon">
                      {r.average}
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </Card>

        {/* Said plainly, because somebody will ask. */}
        <p className="mt-3 text-[11.5px] leading-relaxed text-muted">{t.results.howJudged}</p>

        <Link
          href="/results"
          className="mt-4 block text-center text-[12px] font-semibold text-maroon"
        >
          ← {t.results.back}
        </Link>
      </div>
    </AppShell>
  );
}
