"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { AdminShell } from "@/components/AdminShell";
import { ApproveButton, Card, GhostButton, PlaceBadge, StatusChip } from "@/components/ui";
import type { CompetitionRow, PersonRow } from "@/lib/db/competitions";
import type { ResultRow } from "@/lib/db/results";
import { approveCompetition, correctResult, sendBack } from "./actions";

export function ApprovalQueue({
  pending,
  published,
  competitions,
  people,
}: {
  pending: ResultRow[];
  published: ResultRow[];
  competitions: CompetitionRow[];
  people: PersonRow[];
}) {
  const { t, lang } = useLang();
  const router = useRouter();

  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [correcting, setCorrecting] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", father: "", reason: "" });

  const compById = new Map(competitions.map((c) => [c.id, c]));
  const personById = new Map(people.map((p) => [p.id, p]));
  const title = (c: CompetitionRow | undefined) => (c ? (lang === "ta" ? c.name_ta : c.name_en) : "—");

  function group(rows: ResultRow[]) {
    const byComp = new Map<string, ResultRow[]>();
    for (const row of rows) {
      byComp.set(row.competition_id, [...(byComp.get(row.competition_id) ?? []), row]);
    }
    return [...byComp.entries()].map(([id, items]) => ({
      competition: compById.get(id),
      id,
      items: items.sort((a, b) => a.position - b.position),
    }));
  }

  async function run(key: string, fn: () => Promise<{ ok: true } | { error: string }>) {
    setBusy(key);
    setError(null);
    const result = await fn();
    setBusy(null);
    if ("error" in result) { setError(result.error); return; }
    router.refresh();
  }

  function startCorrection(row: ResultRow) {
    setCorrecting(row.id);
    setForm({ name: row.free_text_name ?? "", father: row.free_text_father_name ?? "", reason: "" });
    setError(null);
  }

  const pendingGroups = group(pending);
  const publishedGroups = group(published);

  return (
    <AdminShell title={t.entry.queue} back="/admin">
      {error ? (
        <p role="alert" className="mb-3 rounded-field border border-[#E7C9BE] bg-[#FDF2EE] px-3 py-2.5 text-[12px] text-[#8E2420]">
          {error}
        </p>
      ) : null}

      {pendingGroups.length === 0 ? (
        <Card><p className="text-[13px] text-muted">{t.entry.queueEmpty}</p></Card>
      ) : (
        <div className="flex flex-col gap-3">
          {pendingGroups.map(({ id, competition, items }) => (
            <Card key={id} tone="accent">
              <div className="flex items-start justify-between gap-2">
                <p className="text-[15px] font-bold">{title(competition)}</p>
                <StatusChip tone="pending">{t.entry.waitingApproval}</StatusChip>
              </div>
              <p className="mt-0.5 text-[11px] text-muted">
                {t.entry.recordedBy}: {personById.get(items[0]?.recorded_by ?? "")?.full_name ?? "—"}
              </p>

              <div className="mt-3 flex flex-col gap-2">
                {items.map((row) => (
                  <div key={row.id} className="flex items-center gap-2.5 rounded-field bg-[#FFFCF5] px-3 py-2">
                    <PlaceBadge
                      place={row.position}
                      motivational={row.position > (competition?.big_prize_places ?? 3)}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold">{row.free_text_name}</p>
                      {row.free_text_father_name ? (
                        <p className="truncate text-[11px] text-muted">{row.free_text_father_name}</p>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex gap-2">
                <GhostButton
                  onClick={() => run(`back-${id}`, () => sendBack(id))}
                  busy={busy === `back-${id}`}
                  disabled={busy !== null}
                  className="flex-1 text-[12.5px]"
                >
                  {t.entry.sendBack}
                </GhostButton>
                <div className="flex-1">
                  <ApproveButton
                    onClick={() => run(`ok-${id}`, () => approveCompetition(id))}
                    busy={busy === `ok-${id}`}
                    disabled={busy !== null}
                  >
                    {busy === `ok-${id}` ? t.entry.approving : t.entry.approveAll}
                  </ApproveButton>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {publishedGroups.length > 0 ? (
        <>
          <p className="mb-2 mt-5 text-[11.5px] font-semibold uppercase tracking-wide text-muted">
            {t.entry.published}
          </p>
          <div className="flex flex-col gap-2">
            {publishedGroups.map(({ id, competition, items }) => (
              <Card key={id}>
                <p className="text-[14.5px] font-bold">{title(competition)}</p>
                <div className="mt-2 flex flex-col gap-1.5">
                  {items.map((row) => (
                    <div key={row.id}>
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-[13px]">
                          {row.position}. {row.free_text_name}
                        </p>
                        <button
                          type="button"
                          onClick={() => startCorrection(row)}
                          className="shrink-0 rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold text-[#5C4A3E]"
                        >
                          {t.entry.correct}
                        </button>
                      </div>

                      {correcting === row.id ? (
                        <div className="mt-2 rounded-field bg-[#FFFCF5] p-3">
                          <input
                            value={form.name}
                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                            placeholder={t.entry.winnerName}
                            className="min-h-tap w-full rounded-field border border-field-line bg-card px-3 py-2 text-[14px]"
                          />
                          <input
                            value={form.father}
                            onChange={(e) => setForm({ ...form, father: e.target.value })}
                            placeholder={t.entry.fatherName}
                            className="min-h-tap mt-2 w-full rounded-field border border-field-line bg-card px-3 py-2 text-[13px]"
                          />
                          <input
                            value={form.reason}
                            onChange={(e) => setForm({ ...form, reason: e.target.value })}
                            placeholder={t.entry.correctionReason}
                            className="min-h-tap mt-2 w-full rounded-field border border-field-line bg-card px-3 py-2 text-[13px]"
                          />
                          <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">{t.entry.reasonNeeded}</p>
                          <div className="mt-2 flex gap-2">
                            <GhostButton onClick={() => setCorrecting(null)} className="flex-1 text-[12px]">
                              {t.admin.cancel}
                            </GhostButton>
                            <div className="flex-1">
                              <ApproveButton
                                busy={busy === `fix-${row.id}`}
                                disabled={busy !== null || !form.reason.trim() || !form.name.trim()}
                                onClick={() =>
                                  run(`fix-${row.id}`, async () => {
                                    const r = await correctResult(row.id, form.name, form.father, form.reason);
                                    if (!("error" in r)) setCorrecting(null);
                                    return r;
                                  })
                                }
                              >
                                {t.admin.save}
                              </ApproveButton>
                            </div>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </>
      ) : null}
    </AdminShell>
  );
}
