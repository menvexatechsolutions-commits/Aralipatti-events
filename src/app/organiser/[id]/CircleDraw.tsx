"use client";

import { useEffect, useState } from "react";
import { Card, DashedButton } from "@/components/ui";
import { MicButton, VoiceHint } from "@/components/ui/MicButton";
import { useLang } from "@/i18n/LanguageProvider";
import { fill } from "@/i18n/fill";

/**
 * Lucky circle.
 *
 * The game: a circle in four quarters, numbered one to four. Everybody
 * stands inside, spread between them. Four slips are shuffled and a
 * child draws one; everyone standing in that quarter is out. The rest
 * spread again and it is drawn again, until one person is left.
 *
 * The paper and the child stay. Nobody argues about lucky circle
 * precisely because the whole village watches a child pull a slip out of
 * a hand, and a phone picking a number would be faster and trusted less.
 * That is the one place in this app where paper beats code.
 *
 * What was awkward was the writing down. The places are learned
 * backwards - the last one standing is first, the one before them is
 * second - but the winner sheet asks for first, then second, then
 * third. So the organiser had to hold the last few in their head in the
 * middle of a shouting crowd and then type them in reverse.
 *
 * Here they write each person down in the order they go out, which is
 * the order things actually happen, and the places are counted back
 * from the end. With twenty prizes the twentieth person out takes
 * twentieth place and the survivor takes first, and nobody does any
 * arithmetic.
 */

export type CirclePlace = { position: number; name: string };

export function CircleDraw({
  competitionId,
  places,
  bigPlaces,
  locked,
  onChange,
}: {
  competitionId: string;
  /** How many places take a prize at all. Settled on the morning. */
  places: number;
  /** Of those, how many take a big prize. */
  bigPlaces: number;
  locked: boolean;
  /** The finished list, newest first, handed up for sending. */
  onChange: (rows: CirclePlace[]) => void;
}) {
  const { t } = useLang();
  const key = `pongal.circle.${competitionId}`;

  /** Everybody who has gone out, oldest first. */
  const [outs, setOuts] = useState<string[]>([]);
  const [survivor, setSurvivor] = useState("");
  const [typing, setTyping] = useState("");

  // A half-written circle survives the phone locking in a pocket.
  useEffect(() => {
    if (locked) return;
    try {
      const saved = localStorage.getItem(key);
      if (saved) {
        const p = JSON.parse(saved) as { outs?: string[]; survivor?: string };
        if (Array.isArray(p.outs)) setOuts(p.outs);
        if (typeof p.survivor === "string") setSurvivor(p.survivor);
      }
    } catch { /* a corrupt draft is not worth an error on the field */ }
  }, [key, locked]);

  useEffect(() => {
    if (locked) return;
    try { localStorage.setItem(key, JSON.stringify({ outs, survivor })); }
    catch { /* full storage: carry on */ }
  }, [outs, survivor, key, locked]);

  /**
   * The place each person takes, counted back from the survivor. The
   * last one out is second, the one before them third, and so on.
   */
  function placeOfOut(index: number) {
    return outs.length + 1 - index;
  }

  useEffect(() => {
    const rows: CirclePlace[] = [];
    if (survivor.trim()) rows.push({ position: 1, name: survivor.trim() });
    outs.forEach((name, i) => {
      const position = placeOfOut(i);
      // Somebody who went out before the prizes begin is not a place.
      if (position <= places && name.trim()) rows.push({ position, name: name.trim() });
    });
    rows.sort((a, b) => a.position - b.position);
    onChange(rows);
    // onChange is a parent setter; re-running on its identity would loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outs, survivor, places]);

  function addOut() {
    const name = typing.trim();
    if (!name) return;
    setOuts([...outs, name]);
    setTyping("");
  }

  return (
    <>
      <Card tone="warm" className="mb-3">
        <p className="text-[12.5px] font-bold leading-snug text-ink">{t.circle.how}</p>
        <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#5C4A3E]">
          {fill(t.circle.startWhen, { n: places })}
        </p>
      </Card>

      {/* The last one standing sits at the top, because that is the
          place everybody is waiting to hear. */}
      <Card className={`mb-3 ${survivor.trim() ? "border-[1.5px] border-maroon" : ""}`}>
        <div className="flex items-center gap-2.5">
          <span className="flex h-[34px] w-[34px] flex-none items-center justify-center rounded-full bg-gold-soft font-latin text-[15px] font-extrabold text-[#4A3208]">
            1
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-bold">{t.circle.lastStanding}</p>
            <p className="mt-[1px] text-[11px] leading-snug text-muted">
              {t.circle.lastStandingHint}
            </p>
          </div>
        </div>
        <div className="mt-2.5 flex items-stretch gap-2">
          <input
            disabled={locked}
            value={survivor}
            onChange={(e) => setSurvivor(e.target.value)}
            placeholder={t.entry.winnerName}
            aria-label={t.circle.lastStanding}
            className="min-h-tap min-w-0 flex-1 rounded-field border border-field-line bg-field px-3 py-2.5 text-[15.5px] font-semibold disabled:text-muted"
          />
          {locked ? null : <MicButton label={t.voice.speakName} onHeard={setSurvivor} />}
        </div>
      </Card>

      {!locked ? (
        <Card className="mb-3">
          <p className="text-[12.5px] font-bold">{t.circle.wentOut}</p>
          <VoiceHint className="mt-1" />
          <div className="mt-2 flex gap-2">
            <input
              value={typing}
              onChange={(e) => setTyping(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addOut(); } }}
              placeholder={t.entry.winnerName}
              aria-label={t.circle.wentOut}
              className="min-h-tap min-w-0 flex-1 rounded-field border border-field-line bg-field px-3 py-2.5 text-[15px]"
            />
            <MicButton
              label={t.voice.speakName}
              onHeard={(heard) => { setTyping(heard); }}
            />
            <button
              type="button"
              onClick={addOut}
              disabled={!typing.trim()}
              className="min-h-tap flex-none rounded-btn bg-maroon px-4 text-[13px] font-bold text-[#FFF3DF] disabled:opacity-40"
            >
              {t.circle.add}
            </button>
          </div>
        </Card>
      ) : null}

      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <p className="text-[13px] font-bold text-muted">{t.circle.outList}</p>
        <span className="text-[11.5px] text-muted">
          {fill(t.circle.countIn, { n: outs.length })}
        </span>
      </div>

      {outs.length === 0 ? (
        <Card>
          <p className="text-[12.5px] text-muted">{t.circle.noneOut}</p>
        </Card>
      ) : (
        <Card className="overflow-hidden p-0">
          {/* Newest at the top: the person who just went out is the one
              being looked at, and they take the best of the remaining
              places. */}
          {outs
            .map((name, i) => ({ name, i, position: placeOfOut(i) }))
            .reverse()
            .map(({ name, i, position }) => {
              const prize = position <= places;
              const big = position <= bigPlaces;
              return (
                <div
                  key={`${i}-${name}`}
                  className="flex items-center gap-3 border-b border-line-soft px-3.5 py-2.5 last:border-b-0"
                >
                  <span
                    className={`flex h-[30px] w-[30px] flex-none items-center justify-center rounded-full font-latin text-[13.5px] font-extrabold ${
                      !prize
                        ? "bg-quiet text-[#9C8468]"
                        : big
                          ? "bg-bronze text-[#4A2D17]"
                          : "bg-tint text-[#5C4A3E]"
                    }`}
                  >
                    {prize ? position : "\u2014"}
                  </span>
                  <p className={`min-w-0 flex-1 text-[14px] font-bold ${prize ? "" : "text-muted"}`}>
                    {name}
                    {!prize ? (
                      <span className="ml-1.5 text-[11px] font-semibold text-muted">
                        ({t.circle.noPrize})
                      </span>
                    ) : null}
                  </p>
                  {!locked ? (
                    <button
                      type="button"
                      onClick={() => setOuts(outs.filter((_, j) => j !== i))}
                      className="min-h-[36px] flex-none rounded-full border border-field-line px-3 text-[11.5px] font-bold text-muted"
                    >
                      {t.circle.undo}
                    </button>
                  ) : null}
                </div>
              );
            })}
        </Card>
      )}

      {!locked && outs.length > 0 ? (
        <div className="mt-3">
          <DashedButton onClick={() => setOuts([])}>{t.circle.clearAll}</DashedButton>
        </div>
      ) : null}
    </>
  );
}

/** Kept out of the component so a parent can clear the same draft. */
export function clearCircleDraft(competitionId: string) {
  try { localStorage.removeItem(`pongal.circle.${competitionId}`); } catch { /* nothing to clean */ }
}
