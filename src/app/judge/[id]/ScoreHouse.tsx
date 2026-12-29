"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import {
  AppShell,
  Card,
  GhostButton,
  HeaderChip,
  PrimaryButton,
  WorkAction,
  WorkBody,
  WorkHeader,
} from "@/components/ui";
import { fill } from "@/i18n/fill";
import { fixHouse, saveMark } from "../actions";
import { pickName } from "@/lib/tamil";

type House = { id: string; house_no: string | null; owner_name: string; owner_name_ta: string | null; street: string | null; status: string };

export function ScoreHouse({
  house,
  existing,
  locked,
  fixable,
  outOf,
}: {
  house: House;
  existing: number | null;
  locked: boolean;
  /** True while nobody has marked this house and this team is still out.
      After that it is the admin's to correct (D81). */
  fixable: boolean;
  /** Ten, fifty or a hundred, as the admin set it on the competition.
      The box and the words beside it follow it. (D106) */
  outOf: number;
}) {
  const { t, lang } = useLang();
  const router = useRouter();

  /**
   * The mark, typed.
   *
   * It was a stepper and six shortcut buttons, then a grid of tiles,
   * and both were more apparatus than the job needs: a judge standing
   * at a gate knows the number before the phone is out of their
   * pocket. One box to put it in, and nothing else on the card. (D107)
   *
   * Empty until this team types something. A pre-filled 80 is a mark
   * nobody gave: tap save without noticing and the house has been
   * judged by accident.
   */
  const [text, setText] = useState(existing === null ? "" : String(existing));

  /**
   * Given is given. A team could change its own mark until it pressed
   * Finish, which made the mark a working figure rather than a record
   * of what was seen at the gate. It is written once now; putting one
   * right is the admin's, with a reason, and it is written down. (D108)
   */
  const given = existing !== null;
  const readOnly = locked || given;
  const mark = text === "" ? null : Number(text);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [fixing, setFixing] = useState(false);
  const [fix, setFix] = useState({
    name: house.owner_name,
    houseNo: house.house_no ?? "",
    street: house.street ?? "",
  });
  const [fixError, setFixError] = useState<string | null>(null);
  /** Asking before recording that a house put out no kolam at all. */
  const [askNoKolam, setAskNoKolam] = useState(false);
  /** A nought was typed into the mark box. It did not land; say why. */
  const [zero, setZero] = useState(false);

  async function save() {
    if (mark === null) return;
    setBusy(true);
    setError(null);
    const result = await saveMark(house.id, mark);
    setBusy(false);
    if ("error" in result) { setError(result.error); return; }
    setSaved(true);
    router.push("/judge");
    router.refresh();
  }

  // Judges mark in tens and then nudge. These are the rungs they
  // actually use; the stepper does the nudging.
  /**
   * A house that put out no kolam.
   *
   * The server action, the policy and the house list have all known
   * about this since the start, and nothing ever called it: a judge
   * standing at a bare doorstep had no way to say so, and the house sat
   * in their pending list for the rest of the morning. It is allowed
   * only while nobody has marked the house, which is the same window
   * that lets a name be corrected.
   */
  async function noKolam() {
    setBusy(true);
    setError(null);
    const result = await saveMark(house.id, null);
    setBusy(false);
    if ("error" in result) { setError(result.error); setAskNoKolam(false); return; }
    router.push("/judge");
    router.refresh();
  }

  // Out of ten or less, every number is a button and there is nothing
  // to nudge. Above that, the stepper and six rungs: half the scale up
  // to all of it. (D107)

  const shown = pickName(lang, house.owner_name, house.owner_name_ta);
  const houseLine = house.house_no ? `${house.house_no} \u00b7 ${shown}` : shown;

  return (
    <AppShell fixed>
      <WorkHeader
        back="/judge"
        backLabel={t.judge.houses}
        crumb={t.work.judging}
        title={houseLine}
        sub={house.street}
        chip={
          locked ? (
            <HeaderChip tone="done">
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true">
                <path d="M4 12.5l5 5L20 7" />
              </svg>
              {t.judge.submitted}
            </HeaderChip>
          ) : null
        }
        extra={
          /* A name mistyped at a gate used to mean ringing the admin on
             the morning they are busiest. A judge can put it right while
             nobody has marked the house; after that it belongs to every
             team and only the admin may touch it (D81). */
          fixable && !fixing ? (
            <button
              type="button"
              onClick={() => { setFixing(true); setFixError(null); }}
              className="flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#C4786F] bg-black/15 px-3 text-[11.5px] font-bold text-gold-warm"
            >
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3Z" />
              </svg>
              {t.judge.fixName}
            </button>
          ) : null
        }
      />

      <WorkBody>
        {fixing ? (
          <Card tone="accent" className="mb-3">
            <p className="text-[14px] font-bold text-ink">{t.judge.fixTitle}</p>
            <p className="mt-1 text-[12px] leading-relaxed text-muted">{t.judge.fixSub}</p>

            <input
              value={fix.name}
              onChange={(e) => setFix({ ...fix, name: e.target.value })}
              placeholder={t.judge.ownerName}
              aria-label={t.judge.ownerName}
              className="min-h-tap mt-3 w-full rounded-field border border-field-line bg-field px-3 py-2.5 text-[15px]"
            />
            <div className="mt-2 grid grid-cols-2 gap-2">
              <input
                value={fix.houseNo}
                onChange={(e) => setFix({ ...fix, houseNo: e.target.value })}
                placeholder={t.judge.houseNo}
                aria-label={t.judge.houseNo}
                className="min-h-tap w-full rounded-field border border-field-line bg-field px-3 py-2.5 text-[15px]"
              />
              <input
                value={fix.street}
                onChange={(e) => setFix({ ...fix, street: e.target.value })}
                placeholder={t.judge.street}
                aria-label={t.judge.street}
                className="min-h-tap w-full rounded-field border border-field-line bg-field px-3 py-2.5 text-[15px]"
              />
            </div>

            {fixError ? (
              <p className="mt-2 text-[12.5px] font-semibold text-maroon">{fixError}</p>
            ) : null}

            <div className="mt-3 flex gap-2">
              <GhostButton onClick={() => setFixing(false)} className="flex-1">
                {t.admin.cancel}
              </GhostButton>
              <div className="flex-1">
                <PrimaryButton
                  onClick={async () => {
                    setFixError(null);
                    const r = await fixHouse({ id: house.id, ...fix });
                    if ("error" in r) { setFixError(r.error); return; }
                    setFixing(false);
                    router.refresh();
                  }}
                >
                  {t.admin.save}
                </PrimaryButton>
              </div>
            </div>
          </Card>
        ) : null}

        {locked ? (
          <Card tone="warm" className="mb-3">
            <p className="text-[12.5px] leading-relaxed text-[#5C4A3E]">{t.judge.waitingOthers}</p>
          </Card>
        ) : given ? (
          <Card tone="warm" className="mb-3">
            <p className="text-[12.5px] leading-relaxed text-[#5C4A3E]">{t.judge.markFinal}</p>
          </Card>
        ) : null}

        {/* The mark is the whole screen. Nothing competes with it. */}
        <Card className="pb-6 pt-5">
          <p className="text-center text-[12px] font-bold text-muted">
            {t.work.yourMark}
          </p>

          {readOnly ? (
            <p className="mt-2 text-center font-latin text-[60px] font-extrabold leading-none text-maroon">
              {mark ?? "\u2013"}
            </p>
          ) : (
            <div className="mt-3 flex items-baseline justify-center gap-2">
              <input
                value={text}
                onChange={(e) => {
                  // Digits only, and never above the scale: typing a 9
                  // after an 8 on a ten-point scale simply does not
                  // land, rather than silently becoming 10.
                  const next = e.target.value.replace(/\D/g, "").slice(0, 3);
                  if (next !== "" && Number(next) === 0) {
                    // A bare nought. The judges do not give one for a
                    // poor kolam, so it is either a slip of the thumb
                    // or somebody meaning "no kolam" - and since a mark
                    // is final once saved, it must not land. (D110)
                    setZero(true);
                    return;
                  }
                  setZero(false);
                  if (next === "" || Number(next) <= outOf) setText(next);
                }}
                inputMode="numeric"
                autoComplete="off"
                placeholder="–"
                aria-label={t.work.yourMark}
                className="w-[140px] rounded-field border-[1.6px] border-field-line bg-field py-2 text-center font-latin text-[52px] font-extrabold leading-none text-maroon placeholder:text-[#E6D8C6] focus:border-maroon focus:outline-none"
              />
              <span className="font-latin text-[19px] font-bold text-muted">/ {outOf}</span>
            </div>
          )}

          {zero && !readOnly ? (
            <p className="mt-3 text-center text-[12.5px] font-semibold leading-snug text-[#8E2420]">
              {t.judge.noZero}
            </p>
          ) : null}
        </Card>

        {error ? (
          <p
            role="alert"
            className="mt-3 rounded-field border border-[#E7C9BE] bg-[#FDF2EE] px-3 py-2.5 text-[12.5px] text-[#8E2420]"
          >
            {error}
          </p>
        ) : null}
      </WorkBody>

      <WorkAction>
        {readOnly ? (
          <GhostButton onClick={() => router.push("/judge")} className="w-full">
            {t.judge.houses}
          </GhostButton>
        ) : askNoKolam ? (
          <div className="rounded-field border border-[#E9C98F] bg-[#FFF8EC] p-3">
            <p className="text-[13px] font-bold leading-snug">{t.judge.noKolamAsk}</p>
            <p className="mt-1.5 text-[12px] leading-relaxed text-[#6B5340]">
              {t.judge.noKolamWhat}
            </p>
            <div className="mt-3 flex gap-2">
              <GhostButton onClick={() => setAskNoKolam(false)} className="flex-1 text-[12.5px]">
                {t.admin.keepIt}
              </GhostButton>
              <button
                type="button"
                onClick={noKolam}
                disabled={busy}
                className="min-h-tap flex-1 rounded-btn bg-maroon text-[12.5px] font-bold text-[#FFF3DF] disabled:opacity-50"
              >
                {t.judge.noKolamDo}
              </button>
            </div>
          </div>
        ) : (
          <>
            <PrimaryButton onClick={save} busy={busy} disabled={busy || mark === null}>
              {busy ? t.admin.saving : saved ? t.judge.saved : t.judge.save}
            </PrimaryButton>

            {/* Only while nobody has marked it — the same window that
                lets a mistyped name be put right. */}
            {fixable ? (
              <button
                type="button"
                onClick={() => setAskNoKolam(true)}
                className="mt-2 min-h-[42px] w-full rounded-btn border border-field-line text-[12.5px] font-bold text-muted"
              >
                {t.judge.noKolam}
              </button>
            ) : null}
          </>
        )}
      </WorkAction>
    </AppShell>
  );
}
