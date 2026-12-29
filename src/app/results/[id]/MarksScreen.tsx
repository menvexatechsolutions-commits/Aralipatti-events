"use client";

import { AppShell, Card, PublicBar, PublicNav } from "@/components/ui";
import { useLang } from "@/i18n/LanguageProvider";

export type MarkRow = {
  position: number;
  name: string;
  nameTa?: string | null;
  /** The average this place was published with. */
  average: number | null;
};

import { fill } from "@/i18n/fill";
import { pickName } from "@/lib/tamil";

export default function MarksScreen({
  nameTa,
  nameEn,
  rows,
  bigPlaces,
  prizePlaces,
  outOf,
}: {
  nameTa: string;
  nameEn: string;
  rows: MarkRow[];
  /** Places taking a big prize. */
  bigPlaces: number;
  /** Places taking a prize at all; everyone below takes the small gift. */
  prizePlaces: number;
  /** What the marks were out of. (D106) */
  outOf: number;
}) {
  const { t, lang } = useLang();
  const en = lang === "en";

  return (
    <AppShell fixed>
      <PublicBar
        title={en ? nameEn : nameTa}
        sub={fill(t.results.allHouses, { n: rows.length })}
        back="/results"
        backLabel={t.results.back}
      />

      <div className="grain min-h-0 flex-1 overflow-y-auto px-[18px] pb-5 pt-3">
        <Card className="overflow-hidden p-0">
          {rows.map((r, i) => {
            // One line across the list, where the prizes stop. Below it
            // is everyone who made a kolam and takes the small gift.
            const cutHere =
              r.position > prizePlaces && (rows[i - 1]?.position ?? 0) <= prizePlaces;
            return (
              <div key={r.position}>
                {cutHere ? (
                  <div className="flex items-center gap-2 bg-tint-warm px-3.5 py-2">
                    <span className="h-px flex-1 bg-field-line" />
                    <span className="text-center text-[10px] font-bold uppercase tracking-[0.5px] text-muted">
                      {t.results.cutLine}
                    </span>
                    <span className="h-px flex-1 bg-field-line" />
                  </div>
                ) : null}

                <div className="flex items-center gap-3 border-b border-line-soft px-3.5 py-[11px] last:border-b-0">
                  <MarkPlace place={r.position} quiet={r.position > bigPlaces} />
                  <p className="min-w-0 flex-1 text-[14px] font-bold leading-snug">{pickName(lang, r.name, r.nameTa)}</p>
                  {r.average !== null ? (
                    <span className="shrink-0 font-latin text-[15px] font-extrabold tabular-nums text-maroon">
                      {r.average}
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </Card>

        {/* Said plainly, because somebody will ask. */}
        <Card tone="warm" className="mt-3">
          <p className="text-[11.5px] leading-[1.7] text-[#5C4A3E]">{fill(t.results.howJudged, { n: outOf })}</p>
        </Card>
      </div>

      <PublicNav
        here="results"
        invitation={t.pub.invitation}
        results={t.pub.results}
      />
    </AppShell>
  );
}

/** Same marker as the winner list, so a house keeps its colour. */
function MarkPlace({ place, quiet }: { place: number; quiet: boolean }) {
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
      className={`flex h-[32px] w-[32px] flex-none items-center justify-center rounded-full font-latin text-[14px] font-extrabold ring-4 ${look}`}
    >
      {place}
    </span>
  );
}
