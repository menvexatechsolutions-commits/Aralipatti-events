"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useLang } from "@/i18n/LanguageProvider";
import { Card, DashedButton, GhostButton, LanguageToggle, PlaceBadge, PrimaryButton, StatusChip } from "@/components/ui";
import type { ResultRow } from "@/lib/db/results";
import { submitWinners } from "../actions";

type Competition = {
  id: string;
  name_ta: string;
  name_en: string;
  max_prize_places: number;
  big_prize_places: number;
  participation_gift: boolean;
  type: string;
};

export type Entrant = {
  id: string;
  kind: "team" | "participant";
  name: string;
  father: string | null;
};

type Row = {
  position: number;
  name: string;
  father: string;
  entrantId?: string | null;
  entrantKind?: "team" | "participant" | null;
};

export function EnterWinners({
  competition,
  results,
  knownNames,
  entrants = [],
}: {
  competition: Competition;
  results: ResultRow[];
  knownNames: { name: string; father: string | null }[];
  entrants?: Entrant[];
}) {
  const { t, lang } = useLang();
  const router = useRouter();

  const published = results.some((r) => r.status === "published");
  const pending = results.some((r) => r.status === "pending_approval");

  const fromServer: Row[] = results.map((r) => ({
    position: r.position,
    name: r.free_text_name ?? "",
    entrantId: r.team_id ?? r.participant_id ?? null,
    entrantKind: r.team_id ? ("team" as const) : r.participant_id ? ("participant" as const) : null,
    father: r.free_text_father_name ?? "",
  }));

  const storageKey = `pongal.draft.${competition.id}`;
  const [rows, setRows] = useState<Row[]>(
    fromServer.length > 0 ? fromServer : [{ position: 1, name: "", father: "", entrantId: null, entrantKind: null }],
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);

  /**
   * A half-typed list survives the phone locking, the browser being killed,
   * or signal dropping on the field. Nothing is lost that was typed, and
   * the draft is cleared only once the server has the result.
   */
  useEffect(() => {
    if (published || pending) return;
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as Row[];
        if (Array.isArray(parsed) && parsed.length > 0) { setRows(parsed); setRestored(true); }
      }
    } catch { /* a corrupt draft is not worth an error on the field */ }
  }, [storageKey, published, pending]);

  useEffect(() => {
    if (published || pending) return;
    try { localStorage.setItem(storageKey, JSON.stringify(rows)); } catch { /* full storage: carry on */ }
  }, [rows, storageKey, published, pending]);

  function update(index: number, patch: Partial<Row>) {
    setRows(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function addRow() {
    const next = rows.length + 1;
    if (next > competition.max_prize_places) return;
    setRows([...rows, { position: next, name: "", father: "", entrantId: null, entrantKind: null }]);
  }

  function removeRow(index: number) {
    // Places are renumbered so they stay 1, 2, 3 with no hole — the
    // database refuses a gap, and a hole is never what anyone meant.
    setRows(rows.filter((_, i) => i !== index).map((row, i) => ({ ...row, position: i + 1 })));
  }

  async function send() {
    setBusy(true);
    setError(null);
    const result = await submitWinners(competition.id, rows);
    setBusy(false);

    if ("error" in result) { setError(result.error); return; }

    try { localStorage.removeItem(storageKey); } catch { /* nothing to clean */ }
    router.push("/organiser");
    router.refresh();
  }

  const filled = rows.filter((r) => r.name.trim()).length;
  const locked = published || pending;

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col bg-cream text-ink">
      <header className="bg-maroon-deep px-4 py-3 text-cream">
        <div className="flex items-center justify-between">
          <Link href="/organiser" className="text-[12px] opacity-80">← {t.admin.back}</Link>
          {competition.type === "team" || competition.type === "registered_individual" ? (
            /* The two screens for one competition, each reachable from the
               other. An organiser standing at the pitch should not have to
               go home and come back to see who is registered. */
            <Link href={`/register/${competition.id}`} className="text-[12px] font-semibold underline opacity-90">
              {t.reg.title}
            </Link>
          ) : null}
          <LanguageToggle onDark />
        </div>
        <h1 className="mt-1.5 text-[16.5px] font-bold">
          {lang === "ta" ? competition.name_ta : competition.name_en}
        </h1>
        <p className="text-[12px] opacity-80">
          {t.entry.ofPlaces.replace("{n}", String(filled)).replace("{max}", String(competition.max_prize_places))}
        </p>
      </header>

      <div className="flex-1 p-4">
        {locked ? (
          <Card tone="accent" className="mb-3">
            <StatusChip tone={published ? "done" : "pending"}>
              {published ? t.entry.published : t.entry.waitingApproval}
            </StatusChip>
          </Card>
        ) : null}

        {restored && !locked ? (
          <Card tone="warm" className="mb-3">
            <p className="text-[12px] text-[#5C4A3E]">{t.entry.draftSaved}</p>
          </Card>
        ) : null}

        <div className="flex flex-col gap-2">
          {rows.map((row, index) => {
            const isBig = row.position <= competition.big_prize_places;
            return (
              <Card key={row.position}>
                <div className="flex items-center gap-2.5">
                  <PlaceBadge place={row.position} motivational={!isBig} />
                  <p className="flex-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
                    {isBig ? t.entry.bigPrize : t.entry.motivational}
                  </p>
                  {!locked && rows.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => removeRow(index)}
                      className="rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold text-[#8E2420]"
                    >
                      {t.entry.removeRow}
                    </button>
                  ) : null}
                </div>

                {entrants.length > 0 ? (
                  /* A registered competition: pick the winner from the
                     list. Retyping the team's name invites a second
                     spelling of a team that is already in the app. */
                  <select
                    disabled={locked}
                    value={row.entrantId ?? ""}
                    onChange={(e) => {
                      const picked = entrants.find((x) => x.id === e.target.value);
                      update(index, {
                        entrantId: picked?.id ?? null,
                        entrantKind: picked?.kind ?? null,
                        name: picked?.name ?? "",
                        father: picked?.father ?? "",
                      });
                    }}
                    className="min-h-tap mt-2.5 w-full rounded-field border border-field-line bg-field px-3 py-2.5 text-[15px] disabled:text-muted"
                  >
                    <option value="">{t.entry.pickEntrant}</option>
                    {entrants
                      .filter(
                        (x) =>
                          // Somebody already placed cannot place again.
                          x.id === row.entrantId ||
                          !rows.some((other) => other.entrantId === x.id),
                      )
                      .map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name}
                          {x.father ? ` — ${x.father}` : ""}
                        </option>
                      ))}
                  </select>
                ) : (
                  <>
                    <input
                      list="known-names"
                      disabled={locked}
                      value={row.name}
                      onChange={(e) => {
                        const match = knownNames.find((k) => k.name === e.target.value);
                        update(index, { name: e.target.value, ...(match?.father ? { father: match.father } : {}) });
                      }}
                      placeholder={t.entry.winnerName}
                      className="min-h-tap mt-2.5 w-full rounded-field border border-field-line bg-field px-3 py-2.5 text-[15px] disabled:text-muted"
                    />
                    <input
                      disabled={locked}
                      value={row.father}
                      onChange={(e) => update(index, { father: e.target.value })}
                      placeholder={t.entry.fatherName}
                      className="min-h-tap mt-2 w-full rounded-field border border-field-line bg-field px-3 py-2.5 text-[14px] disabled:text-muted"
                    />
                  </>
                )}
              </Card>
            );
          })}
        </div>

        <datalist id="known-names">
          {knownNames.map((k) => <option key={k.name} value={k.name} />)}
        </datalist>

        {!locked ? (
          <>
            {rows.length < competition.max_prize_places ? (
              <div className="mt-3">
                <DashedButton onClick={addRow}>
                  + {t.entry.addWinner} ({rows.length + 1}/{competition.max_prize_places})
                </DashedButton>
              </div>
            ) : null}

            <p className="mt-2 text-center text-[11px] text-muted">{t.entry.fewerOk}</p>

            {error ? (
              <p role="alert" className="mt-3 rounded-field border border-[#E7C9BE] bg-[#FDF2EE] px-3 py-2.5 text-[12px] text-[#8E2420]">
                {error}
              </p>
            ) : null}

            <div className="mt-3">
              <PrimaryButton onClick={send} busy={busy} disabled={busy || filled === 0}>
                {busy ? t.entry.sending : t.entry.sendToAdmin}
              </PrimaryButton>
            </div>
          </>
        ) : (
          <div className="mt-4">
            <GhostButton onClick={() => router.push("/organiser")} className="w-full">
              {t.admin.back}
            </GhostButton>
          </div>
        )}
      </div>
    </main>
  );
}
