"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import {
  AppShell,
  Card,
  DashedButton,
  GhostButton,
  HeaderChip,
  HeaderLink,
  PrimaryButton,
  WorkAction,
  WorkBody,
  WorkHeader,
} from "@/components/ui";
import { fill } from "@/i18n/fill";
import type { ResultRow } from "@/lib/db/results";
import { submitWinners } from "../actions";
import { MicButton, VoiceHint } from "@/components/ui/MicButton";
import { CircleDraw, clearCircleDraft, type CirclePlace } from "./CircleDraw";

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
  const isCircle = competition.type === "chance";
  const [circleRows, setCircleRows] = useState<CirclePlace[]>([]);

  /**
   * A half-typed list survives the phone locking, the browser being killed,
   * or signal dropping on the field. Nothing is lost that was typed, and
   * the draft is cleared only once the server has the result.
   */
  useEffect(() => {
    if (published || pending || isCircle) return;
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as Row[];
        // Only a draft with a name in it is worth restoring, and worth
        // telling them about. An empty one is what merely opening the
        // screen leaves behind, and saying "saved on this phone" over
        // nothing teaches them to distrust the message.
        if (Array.isArray(parsed) && parsed.some((r) => r?.name?.trim())) {
          setRows(parsed);
          setRestored(true);
        }
      }
    } catch { /* a corrupt draft is not worth an error on the field */ }
  }, [storageKey, published, pending, isCircle]);

  useEffect(() => {
    if (published || pending || isCircle) return;
    try {
      if (rows.some((r) => r.name.trim())) localStorage.setItem(storageKey, JSON.stringify(rows));
      else localStorage.removeItem(storageKey);
    } catch { /* full storage: carry on */ }
  }, [rows, storageKey, published, pending, isCircle]);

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
    if (isCircle && !circleRows.some((r) => r.position === 1)) {
      setError(t.circle.needWinner);
      return;
    }
    setBusy(true);
    setError(null);
    const result = await submitWinners(
      competition.id,
      isCircle ? circleRows.map((r) => ({ ...r, father: "" })) : rows,
    );
    setBusy(false);

    if ("error" in result) { setError(result.error); return; }

    try { localStorage.removeItem(storageKey); } catch { /* nothing to clean */ }
    if (isCircle) clearCircleDraft(competition.id);
    router.push("/organiser");
    router.refresh();
  }

  const locked = published || pending;
  // Once it is sent, the draw is gone and what counts is what the server
  // holds. Before that, the circle counts its own list.
  const filled = isCircle && !locked
    ? circleRows.length
    : rows.filter((r) => r.name.trim()).length;

  const needsList =
    competition.type === "team" || competition.type === "registered_individual";

  return (
    <AppShell fixed>
      <WorkHeader
        back="/organiser"
        backLabel={t.entry.myCompetitions}
        crumb={t.work.winners}
        title={lang === "ta" ? competition.name_ta : competition.name_en}
        sub={fill(t.entry.ofPlaces, {
          n: filled,
          max: competition.max_prize_places,
        })}
        chip={
          locked ? (
            <HeaderChip tone={published ? "done" : "waiting"}>
              {published ? t.entry.published : t.entry.waitingApproval}
            </HeaderChip>
          ) : null
        }
        extra={
          /* The two screens for one competition, each reachable from the
             other. An organiser standing at the pitch should not have to
             go home and come back to see who is registered. */
          needsList ? (
            <HeaderLink href={`/register/${competition.id}`}>
              {t.work.seeRegistered}
            </HeaderLink>
          ) : null
        }
      />

      <WorkBody>
        {restored && !locked ? (
          <Card tone="warm" className="mb-3 flex items-center gap-2.5">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#8A5A10" strokeWidth="2" aria-hidden="true" className="flex-none">
              <circle cx="12" cy="12" r="8.5" />
              <path d="M12 7.5V12l3 2" />
            </svg>
            <p className="text-[12px] text-[#5C4A3E]">{t.entry.draftSaved}</p>
          </Card>
        ) : null}

        {isCircle && !locked ? (
          <CircleDraw
            competitionId={competition.id}
            places={competition.max_prize_places}
            bigPlaces={competition.big_prize_places}
            locked={locked}
            onChange={setCircleRows}
          />
        ) : null}

        {isCircle && !locked ? null : (
        <>
        <p className="mb-1 text-[13px] font-bold text-muted">{t.work.whoWon}</p>
        {locked ? null : <VoiceHint className="mb-2" />}

        <div className="flex flex-col gap-2.5">
          {rows.map((row, index) => {
            const isBig = row.position <= competition.big_prize_places;
            return (
              <Card key={row.position} className="overflow-hidden p-0">
                <div
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 ${
                    isBig ? "bg-gold-tint" : "bg-tint-warm"
                  }`}
                >
                  <EntryPlace place={row.position} quiet={!isBig} />
                  <p className="min-w-0 flex-1 text-[12px] font-bold leading-snug text-[#5C4A3E]">
                    {isBig ? t.entry.bigPrize : t.entry.motivational}
                  </p>
                  {!locked && rows.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => removeRow(index)}
                      className="flex min-h-[34px] flex-none items-center rounded-full border border-field-line bg-white px-3 text-[11.5px] font-bold text-maroon"
                    >
                      {t.entry.removeRow}
                    </button>
                  ) : null}
                </div>

                <div className="px-3.5 pb-3.5 pt-3">
                  {entrants.length > 0 ? (
                    /* A registered competition: pick the winner from the
                       list. Retyping the team's name invites a second
                       spelling of a team that is already in the app. */
                    <select
                      disabled={locked}
                      aria-label={t.entry.pickEntrant}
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
                      className="min-h-tap w-full rounded-field border border-field-line bg-field px-3 py-2.5 text-[15px] disabled:text-muted"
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
                            {x.father ? ` \u2014 ${x.father}` : ""}
                          </option>
                        ))}
                    </select>
                  ) : (
                    <>
                      <div className="flex items-stretch gap-2">
                        <input
                          list="known-names"
                          disabled={locked}
                          value={row.name}
                          onChange={(e) => {
                            const match = knownNames.find((k) => k.name === e.target.value);
                            update(index, {
                              name: e.target.value,
                              ...(match?.father ? { father: match.father } : {}),
                            });
                          }}
                          placeholder={t.entry.winnerName}
                          aria-label={t.entry.winnerName}
                          className="min-h-tap min-w-0 flex-1 rounded-field border border-field-line bg-field px-3 py-2.5 text-[15.5px] font-semibold disabled:text-muted"
                        />
                        {/* Speak the name instead of typing it. Whatever
                            comes back is read in the box before it is sent. */}
                        {locked ? null : (
                          <MicButton
                            label={t.voice.speakName}
                            onHeard={(heard) => update(index, { name: heard })}
                          />
                        )}
                      </div>
                      {/* A lucky circle never asks for a father's name, and a
                          sent result that has none should not show an empty
                          grey box where a name ought to be. */}
                      {isCircle || (locked && !row.father.trim()) ? null : (
                        <div className="mt-2 flex items-stretch gap-2">
                          <input
                            disabled={locked}
                            value={row.father}
                            onChange={(e) => update(index, { father: e.target.value })}
                            placeholder={t.entry.fatherName}
                            aria-label={t.entry.fatherName}
                            className="min-h-tap min-w-0 flex-1 rounded-field border border-field-line bg-field px-3 py-2.5 text-[14px] disabled:text-muted"
                          />
                          {locked ? null : (
                            <MicButton
                              label={t.entry.fatherName}
                              onHeard={(heard) => update(index, { father: heard })}
                            />
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </Card>
            );
          })}
        </div>

        <datalist id="known-names">
          {knownNames.map((k) => <option key={k.name} value={k.name} />)}
        </datalist>

        {!locked && rows.length < competition.max_prize_places ? (
          <div className="mt-3">
            <DashedButton onClick={addRow}>
              + {t.entry.addWinner} ({rows.length + 1}/{competition.max_prize_places})
            </DashedButton>
          </div>
        ) : null}
        </>
        )}

        {error ? (
          <p
            role="alert"
            className="mt-3 rounded-field border border-[#E7C9BE] bg-[#FDF2EE] px-3 py-2.5 text-[12.5px] text-[#8E2420]"
          >
            {error}
          </p>
        ) : null}
      </WorkBody>

      <WorkAction note={locked ? null : t.entry.fewerOk}>
        {locked ? (
          <GhostButton onClick={() => router.push("/organiser")} className="w-full">
            {t.entry.myCompetitions}
          </GhostButton>
        ) : (
          <PrimaryButton onClick={send} busy={busy} disabled={busy || filled === 0}>
            {busy ? t.entry.sending : t.entry.sendToAdmin}
          </PrimaryButton>
        )}
      </WorkAction>
    </AppShell>
  );
}

/** The place marker on the winner sheet. */
function EntryPlace({ place, quiet }: { place: number; quiet: boolean }) {
  const look = quiet
    ? "bg-white text-[#6B584B]"
    : place === 1
      ? "bg-gold-soft text-[#4A3208]"
      : place === 2
        ? "bg-silver text-[#3A352D]"
        : place === 3
          ? "bg-bronze text-[#4A2D17]"
          : "bg-white text-[#6B584B]";
  return (
    <span
      className={`flex h-[30px] w-[30px] flex-none items-center justify-center rounded-full font-latin text-[14px] font-extrabold ${look}`}
    >
      {place}
    </span>
  );
}
