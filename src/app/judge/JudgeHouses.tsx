"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { RoleNav } from "@/components/RoleNav";
import { Card, DashedButton, GhostButton, LanguageToggle, PrimaryButton, ProgressBar, StatusChip } from "@/components/ui";
import { addHouse, findHouse, type Match } from "./actions";

type House = { id: string; house_no: string | null; owner_name: string; street: string | null; status: string };

export function JudgeHouses({
  teamName,
  submittedAt,
  houses,
  myMarks,
}: {
  teamName: string | null;
  submittedAt: string | null;
  houses: House[];
  myMarks: { house_id: string; mark: number }[];
}) {
  const { t } = useLang();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  // `phone` stays in the shape and is simply never filled while the
  // field is hidden, so nothing downstream had to change. (D60)
  const [form, setForm] = useState({ phone: "", name: "", houseNo: "", street: "" });
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const markedIds = new Set(myMarks.map((m) => m.house_id));
  const done = houses.filter((h) => markedIds.has(h.id)).length;

  const needle = query.trim().toLowerCase();
  const shown = needle
    ? houses.filter(
        (h) =>
          h.owner_name.toLowerCase().includes(needle) ||
          (h.house_no ?? "").toLowerCase().includes(needle) ||
          (h.street ?? "").toLowerCase().includes(needle),
      )
    : houses;

  if (!teamName) {
    return (
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col bg-cream p-4 text-ink">
        <Card tone="warm"><p className="text-[13px] leading-relaxed">{t.judge.noTeam}</p></Card>
      </main>
    );
  }

  /**
   * Checked before the house is added, not after. Two controls: the mobile
   * number, and the name. The number is the one that settles it; the name
   * is there for the moment somebody mistypes a digit.
   */
  async function check() {
    setBusy(true);
    setError(null);
    const found = await findHouse(form.phone, form.name, form.houseNo);
    setBusy(false);
    setMatches(found);
    if (found.length === 0) await create();
  }

  async function create() {
    setBusy(true);
    const result = await addHouse(form);
    setBusy(false);
    if ("error" in result) { setError(result.error); return; }
    setAdding(false);
    setMatches(null);
    setForm({ phone: "", name: "", houseNo: "", street: form.street });
    router.push(`/judge/${result.id}`);
  }

  const locked = Boolean(submittedAt);

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col bg-cream text-ink">
      <header className="bg-maroon-deep px-4 py-3 text-cream">
        <div className="flex items-center justify-between">
          <p className="text-[12px] opacity-80">{teamName}</p>
          <LanguageToggle onDark />
        </div>
        <h1 className="mt-1.5 text-[17px] font-bold">{t.judge.houses}</h1>
        <p className="mt-0.5 text-[12px] opacity-85">
          {t.judge.yourProgress.replace("{done}", String(done)).replace("{total}", String(houses.length))}
        </p>
        <div className="mt-2">
          <ProgressBar value={done} max={Math.max(houses.length, 1)} />
        </div>
      </header>

      <div className="flex-1 p-4">
        {locked ? (
          <Card tone="accent" className="mb-3">
            <StatusChip tone="done">{t.judge.submitted}</StatusChip>
            <p className="mt-2 text-[12px] leading-relaxed text-[#5C4A3E]">{t.judge.waitingOthers}</p>
          </Card>
        ) : null}

        {!locked && adding ? (
          <Card className="mb-3">
            {/* The mobile number is hidden for now (D60). Asking a
                stranger at their gate for a phone number before judging
                their kolam is a worse first sentence than it looked on
                paper. The column and every line that handles it are left
                in place, so bringing it back is uncommenting this block.
                Matching now rests on house number and owner name, and
                the near-match warning below still does its job. */}
            <input
              value={form.name}
              onChange={(e) => { setForm({ ...form, name: e.target.value }); setMatches(null); }}
              placeholder={t.judge.ownerName}
              className="min-h-tap mt-2 w-full rounded-field border border-field-line bg-field px-3 py-2.5 text-[15px]"
            />
            <div className="mt-2 flex gap-2">
              <input
                value={form.houseNo}
                onChange={(e) => setForm({ ...form, houseNo: e.target.value })}
                placeholder={t.judge.houseNo}
                className="min-h-tap w-1/2 rounded-field border border-field-line bg-field px-3 py-2.5 text-[14px]"
              />
              <input
                value={form.street}
                onChange={(e) => setForm({ ...form, street: e.target.value })}
                placeholder={t.judge.street}
                className="min-h-tap w-1/2 rounded-field border border-field-line bg-field px-3 py-2.5 text-[14px]"
              />
            </div>

            {matches && matches.length > 0 ? (
              <div className="mt-3 rounded-field border border-[#E2CFB2] bg-[#FFFCF5] p-3">
                <p className="text-[12px] font-semibold text-[#8A5A10]">
                  {matches[0].certainty === "exact" ? t.judge.alreadyThere : t.judge.similarName}
                </p>
                <div className="mt-2 flex flex-col gap-1.5">
                  {matches.map((m) => (
                    <Link
                      key={m.id}
                      href={`/judge/${m.id}`}
                      className="flex items-center justify-between rounded-field bg-card px-3 py-2"
                    >
                      <span className="truncate text-[13px] font-semibold">
                        {m.house_no ? `${m.house_no} · ` : ""}{m.owner_name}
                      </span>
                      <span className="shrink-0 text-[11px] font-semibold text-maroon">{t.judge.openIt} →</span>
                    </Link>
                  ))}
                </div>
                {matches[0].certainty === "similar" ? (
                  <button
                    type="button"
                    onClick={create}
                    disabled={busy}
                    className="mt-2.5 w-full rounded-field border border-dashed border-gold px-3 py-2 text-[12px] font-semibold text-[#8A5A10]"
                  >
                    {t.judge.stillAdd}
                  </button>
                ) : null}
              </div>
            ) : null}

            {error ? (
              <p role="alert" className="mt-3 rounded-field border border-[#E7C9BE] bg-[#FDF2EE] px-3 py-2.5 text-[12px] text-[#8E2420]">
                {error}
              </p>
            ) : null}

            <div className="mt-3 flex gap-2">
              <GhostButton onClick={() => { setAdding(false); setMatches(null); setError(null); }} className="flex-1">
                {t.admin.cancel}
              </GhostButton>
              <div className="flex-1">
                <PrimaryButton onClick={check} busy={busy} disabled={busy || !form.name.trim()}>
                  {busy ? t.admin.saving : t.admin.save}
                </PrimaryButton>
              </div>
            </div>
          </Card>
        ) : null}

        {!locked && !adding ? (
          <div className="mb-3">
            <DashedButton onClick={() => { setAdding(true); setMatches(null); }}>
              + {t.judge.addHouse}
            </DashedButton>
          </div>
        ) : null}

        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.judge.searchHouse}
          className="min-h-tap mb-3 w-full rounded-field border border-field-line bg-field px-3 py-2.5 text-[15px]"
        />

        <div className="flex flex-col gap-2">
          {shown.map((house) => {
            const mark = myMarks.find((m) => m.house_id === house.id);
            return (
              <Link key={house.id} href={`/judge/${house.id}`} className="block">
                <Card>
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[14.5px] font-bold">
                        {house.house_no ? `${house.house_no} · ` : ""}{house.owner_name}
                      </p>
                      {house.street ? <p className="mt-0.5 text-[11.5px] text-muted">{house.street}</p> : null}
                    </div>
                    {mark ? (
                      <span className="shrink-0 rounded-full bg-[#E9F3EC] px-3 py-1 text-[13px] font-bold text-green">
                        {mark.mark}
                      </span>
                    ) : (
                      <StatusChip tone="quiet">{t.judge.notMarked}</StatusChip>
                    )}
                  </div>
                </Card>
              </Link>
            );
          })}
          {shown.length === 0 ? <Card><p className="text-[13px] text-muted">{t.admin.empty}</p></Card> : null}
        </div>

        {!locked && houses.length > 0 ? (
          <div className="mt-5">
            <FinishButton disabled={pending} onDone={() => startTransition(() => router.refresh())} />
          </div>
        ) : null}

        <RoleNav home="/judge" />
      </div>
    </main>
  );
}

function FinishButton({ disabled, onDone }: { disabled: boolean; onDone: () => void }) {
  const { t } = useLang();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!confirming) {
    return <GhostButton onClick={() => setConfirming(true)} className="w-full">{t.judge.finish}</GhostButton>;
  }

  return (
    <Card tone="warm">
      <p className="text-[12.5px] leading-relaxed text-[#5C4A3E]">{t.judge.finishWarn}</p>
      <div className="mt-3 flex gap-2">
        <GhostButton onClick={() => setConfirming(false)} className="flex-1">{t.admin.cancel}</GhostButton>
        <div className="flex-1">
          <PrimaryButton
            busy={busy}
            disabled={busy || disabled}
            onClick={async () => {
              setBusy(true);
              const { submitTeam } = await import("./actions");
              await submitTeam();
              setBusy(false);
              onDone();
            }}
          >
            {t.judge.finishConfirm}
          </PrimaryButton>
        </div>
      </div>
    </Card>
  );
}
