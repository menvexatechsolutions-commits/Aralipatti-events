"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { Card, GhostButton, LanguageToggle, PrimaryButton, Stepper, StatusChip } from "@/components/ui";
import { saveMark } from "../actions";

type House = { id: string; house_no: string | null; owner_name: string; street: string | null; status: string };

export function ScoreHouse({
  house,
  existing,
  locked,
}: {
  house: House;
  existing: number | null;
  locked: boolean;
}) {
  const { t } = useLang();
  const router = useRouter();

  /**
   * Null until this team chooses a number, and the stepper shows a dash,
   * not a figure. A pre-filled 80 is a mark nobody gave: tap save without
   * noticing and the house has been judged by accident.
   */
  const [mark, setMark] = useState<number | null>(existing);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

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

  const quick = [60, 70, 80, 90];

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col bg-cream text-ink">
      <header className="bg-maroon-deep px-4 py-3 text-cream">
        <div className="flex items-center justify-between">
          <Link href="/judge" className="text-[12px] opacity-80">← {t.admin.back}</Link>
          <LanguageToggle onDark />
        </div>
        <h1 className="mt-1.5 text-[17px] font-bold">
          {house.house_no ? `${house.house_no} · ` : ""}{house.owner_name}
        </h1>
        {house.street ? <p className="text-[12px] opacity-80">{house.street}</p> : null}
      </header>

      <div className="flex-1 p-4">
        {locked ? (
          <Card tone="accent" className="mb-3">
            <StatusChip tone="done">{t.judge.submitted}</StatusChip>
            <p className="mt-2 text-[12px] leading-relaxed text-[#5C4A3E]">{t.judge.waitingOthers}</p>
          </Card>
        ) : null}

        <Card>
          <p className="text-center text-[11.5px] font-semibold uppercase tracking-wide text-muted">
            {t.judge.mark} · {t.judge.outOf100}
          </p>

          <div className="mt-4 flex items-center justify-center gap-5">
            <Stepper value={mark} onChange={setMark} min={0} max={100} size="lg" fallback={80} />
          </div>

          {!locked ? (
            <div className="mt-5 flex justify-center gap-2">
              {quick.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setMark(n)}
                  className={`min-h-tap w-14 rounded-full border text-[14px] font-bold ${
                    mark === n ? "border-maroon bg-maroon text-cream" : "border-line bg-field text-[#5C4A3E]"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          ) : null}
        </Card>

        {error ? (
          <p role="alert" className="mt-3 rounded-field border border-[#E7C9BE] bg-[#FDF2EE] px-3 py-2.5 text-[12px] text-[#8E2420]">
            {error}
          </p>
        ) : null}

        {!locked ? (
          <div className="mt-4">
            <PrimaryButton onClick={save} busy={busy} disabled={busy || mark === null}>
              {busy ? t.admin.saving : saved ? t.judge.saved : t.judge.save}
            </PrimaryButton>
            <p className="mt-2 text-center text-[11px] leading-relaxed text-muted">
              {t.judge.noKolam} — {t.admin.back}
            </p>
          </div>
        ) : (
          <div className="mt-4">
            <GhostButton onClick={() => router.push("/judge")} className="w-full">{t.admin.back}</GhostButton>
          </div>
        )}
      </div>
    </main>
  );
}
