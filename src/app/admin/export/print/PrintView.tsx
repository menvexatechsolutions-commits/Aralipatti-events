"use client";

import Link from "next/link";
import { useLang } from "@/i18n/LanguageProvider";
import type { ExportRow } from "@/lib/db/export";

/**
 * The paper list, for the prize-giving.
 *
 * Deliberately plain: black on white, grouped by competition, places in
 * order. It is read standing up, in front of a crowd, probably in poor
 * light, by somebody holding a microphone in the other hand.
 */
export default function PrintView({ ta, en }: { ta: ExportRow[]; en: ExportRow[] }) {
  const { t, lang } = useLang();
  const rows = lang === "en" ? en : ta;

  const groups: { key: string; category: string; competition: string; rows: ExportRow[] }[] = [];
  for (const r of rows) {
    const key = `${r.category}|${r.competition}`;
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.rows.push(r);
    else groups.push({ key, category: r.category, competition: r.competition, rows: [r] });
  }

  return (
    <main className="mx-auto w-full max-w-[760px] bg-white p-6 text-[#111] print:p-0">
      {/* Nothing in this bar belongs on paper. */}
      <div className="mb-5 flex items-center justify-between gap-3 print:hidden">
        <Link href="/admin/export" className="text-[12.5px] font-semibold text-maroon">
          ← {t.nav.back}
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="h-11 rounded-btn bg-maroon px-5 text-[13px] font-bold text-[#FFF3DF]"
        >
          {t.export.print}
        </button>
      </div>

      <h1 className="text-[22px] font-bold">{t.app.name}</h1>
      <p className="mt-0.5 text-[13px]">{t.app.place} · {t.app.dates}</p>
      <hr className="my-4 border-[#999]" />

      {groups.length === 0 ? (
        <p className="text-[14px]">{t.export.nothing}</p>
      ) : (
        groups.map((g) => (
          // A competition is never split across two sheets: somebody
          // reading the second place off the next page is how a name gets
          // missed.
          <section key={g.key} className="mb-6 break-inside-avoid">
            <h2 className="text-[15px] font-bold">{g.competition}</h2>
            <p className="text-[12px] text-[#555]">{g.category}</p>

            <table className="mt-1.5 w-full border-collapse text-[13.5px]">
              <tbody>
                {g.rows.map((r) => (
                  <tr key={r.position} className="border-b border-[#DDD]">
                    <td className="w-8 py-1.5 font-bold tabular-nums">{r.position}</td>
                    <td className="py-1.5">
                      {r.name}
                      {r.father ? <span className="text-[#555]"> · {r.father}</span> : null}
                      {/* A team win prints one line per player, so the
                          team name goes beside each of them (D56). */}
                      {r.team ? <span className="text-[#555]"> · {r.team}</span> : null}
                    </td>
                    <td className="w-24 py-1.5 text-right text-[11.5px] text-[#555]">
                      {r.big ? "" : t.results.motivational}
                    </td>
                    {/* A box to tick as each prize is handed over, which is
                        what the paper is actually for. */}
                    <td className="w-7 py-1.5 text-right">
                      <span className="inline-block h-4 w-4 border border-[#666]" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))
      )}
    </main>
  );
}
