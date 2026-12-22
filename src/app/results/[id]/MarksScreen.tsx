"use client";

import Link from "next/link";
import { AppShell, Card, LanguageToggle, PlaceBadge } from "@/components/ui";
import { useLang } from "@/i18n/LanguageProvider";

export type MarkRow = {
  position: number;
  name: string;
  /** One entry per judge team, in team order; null where that team did not mark. */
  marks: (number | null)[];
  average: number | null;
  counted: number;
};

function fill(s: string, vars: Record<string, string | number>) {
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}

export default function MarksScreen({
  nameTa,
  nameEn,
  teams,
  rows,
  bigPlaces,
  showMarks,
}: {
  nameTa: string;
  nameEn: string;
  teams: string[];
  rows: MarkRow[];
  bigPlaces: number;
  showMarks: boolean;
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
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-3">
        {rows.length === 0 ? (
          <Card tone="warm">
            <p className="text-[13px]">{t.results.waiting}</p>
          </Card>
        ) : (
          <>
            {/* The places, which is what most people came for. */}
            <Card>
              {rows.map((r) => (
                <div
                  key={r.position}
                  className="flex items-center gap-2.5 border-b border-[#F3E9D8] py-[9px] last:border-b-0"
                >
                  <PlaceBadge place={r.position} motivational={r.position > bigPlaces} />
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">
                    {r.name}
                  </span>
                  {r.average !== null ? (
                    <span
                      className={`text-[13px] font-bold tabular-nums ${
                        r.position > bigPlaces ? "text-muted" : "text-maroon"
                      }`}
                    >
                      {r.average.toFixed(1)}
                    </span>
                  ) : null}
                </div>
              ))}
            </Card>

            {/* Every judge team's own mark, so anybody can add it up
                themselves. This is what the notebook never allowed. */}
            {showMarks ? (
              <Card className="mt-3 px-3 pb-1.5 pt-3">
                <h2 className="mb-[9px] text-[13.5px] font-bold">{t.results.marks}</h2>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-[11.5px]">
                    <thead>
                      <tr className="text-muted">
                        <th scope="col" className="w-[34%] pb-1.5 text-left font-semibold">
                          {t.results.house}
                        </th>
                        {teams.map((tm) => (
                          <th key={tm} scope="col" className="pb-1.5 text-center font-semibold">
                            {tm}
                          </th>
                        ))}
                        <th scope="col" className="pb-1.5 text-center font-semibold">
                          {t.results.average}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.position} className="border-t border-[#F3E9D8]">
                          <th scope="row" className="py-2 text-left font-semibold">
                            <span className="block truncate">{r.name}</span>
                            {/* D30: a house judged by three of four teams is
                                averaged over three, and says so. */}
                            {r.counted < teams.length ? (
                              <span className="block text-[10px] font-normal text-muted">
                                {fill(t.rangoli.ofTeams, { n: r.counted })}
                              </span>
                            ) : null}
                          </th>
                          {r.marks.map((m, i) => (
                            <td key={i} className="py-2 text-center tabular-nums">
                              {m ?? <span className="text-muted">–</span>}
                            </td>
                          ))}
                          <td
                            className={`py-2 text-center text-[12.5px] font-bold tabular-nums ${
                              r.position > bigPlaces ? "" : "text-maroon"
                            }`}
                          >
                            {r.average?.toFixed(1) ?? "–"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            ) : null}
          </>
        )}
      </div>
    </AppShell>
  );
}
