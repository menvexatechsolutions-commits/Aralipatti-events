"use client";

import Link from "next/link";
import { AdminShell } from "@/components/AdminShell";
import { Card, StatusChip } from "@/components/ui";
import { useLang } from "@/i18n/LanguageProvider";

export type Change = {
  id: string;
  entity: string;
  action: string;
  who: string;
  reason: string | null;
  at: string;
  what: string | null;
};

const ENTITY: Record<string, { ta: string; en: string }> = {
  results: { ta: "முடிவு", en: "Result" },
  competition_helpers: { ta: "மாற்று ஏற்பாட்டாளர்", en: "Stand-in" },
  profiles: { ta: "கணக்கு", en: "Account" },
  competitions: { ta: "போட்டி", en: "Competition" },
};

export default function ExportScreen({ changes }: { changes: Change[] }) {
  const { t, lang } = useLang();
  const en = lang === "en";

  return (
    <AdminShell title={t.export.title} back="/admin">
      <p className="text-[12.5px] leading-relaxed text-muted">{t.export.sub}</p>

      <Link
        href="/admin/export/print"
        className="mt-3 flex h-12 items-center justify-center rounded-btn bg-maroon text-[13.5px] font-bold text-[#FFF3DF]"
      >
        {t.export.prizeList}
      </Link>
      <p className="mt-1 text-center text-[11px] text-muted">{t.export.prizeListSub}</p>

      <a
        href={`/api/admin/export?lang=${lang}`}
        className="mt-3 flex h-12 items-center justify-center rounded-btn border border-field-line bg-white text-[13.5px] font-bold text-ink"
      >
        {t.export.csv}
      </a>
      <p className="mt-1 text-center text-[11px] text-muted">{t.export.csvSub}</p>

      <section className="mt-6">
        <h2 className="text-[13px] font-bold text-ink">{t.export.audit}</h2>
        <p className="mt-0.5 text-[11.5px] text-muted">{t.export.auditSub}</p>

        {changes.length === 0 ? (
          <Card className="mt-2">
            <p className="text-[13px] text-muted">{t.export.noChanges}</p>
          </Card>
        ) : (
          <div className="mt-2 flex flex-col gap-2">
            {changes.map((c) => {
              const label = ENTITY[c.entity];
              return (
                <Card key={c.id}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold">
                        {label ? (en ? label.en : label.ta) : c.entity}
                        {c.what ? <span className="font-normal text-muted"> · {c.what}</span> : null}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {c.who} · {new Date(c.at).toLocaleString(en ? "en-IN" : "ta-IN", {
                          timeZone: "Asia/Kolkata",
                          day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
                        })}
                      </p>
                    </div>
                    <StatusChip tone={c.action === "delete" ? "pending" : "quiet"}>
                      {c.action}
                    </StatusChip>
                  </div>

                  {/* The reason a published result was changed. The database
                      refuses the change without one, so this is never blank
                      where it matters. */}
                  {c.reason ? (
                    <p className="mt-1.5 border-t border-[#F3E9D8] pt-1.5 text-[11.5px] text-[#5C4A3E]">
                      {t.export.why}: {c.reason}
                    </p>
                  ) : null}
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </AdminShell>
  );
}
