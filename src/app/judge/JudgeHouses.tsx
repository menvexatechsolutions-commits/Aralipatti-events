"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { fill } from "@/i18n/fill";
import {
  AppShell,
  Card,
  GhostButton,
  HomeHeader,
  HomeNav,
  PrimaryButton,
  StatusChip,
  TamilName,
} from "@/components/ui";
import {
  IconHome,
  IconList,
  IconPerson,
} from "@/components/ui/icons";
import { addHouse, findHouse, type Match } from "./actions";
import { pickName } from "@/lib/tamil";

type House = { id: string; house_no: string | null; owner_name: string; owner_name_ta: string | null; street: string | null; status: string };

export function JudgeHouses({
  name,
  teamName,
  submittedAt,
  houses,
  myMarks,
  teams,
  myTeamId,
  coverage,
  outOf,
}: {
  name: string;
  teamName: string | null;
  submittedAt: string | null;
  houses: House[];
  myMarks: { house_id: string; mark: number }[];
  teams: { id: string; name: string }[];
  myTeamId: string | null;
  coverage: { house_id: string; judge_team_id: string }[];
  /** Ten, fifty or a hundred, as the admin set it. (D106) */
  outOf: number;
}) {
  const { t, lang } = useLang();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [tab, setTab] = useState<"pending" | "done">("pending");
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  // `phone` stays in the shape and is simply never filled while the
  // field is hidden, so nothing downstream had to change. (D60)
  const [form, setForm] = useState({ phone: "", name: "", nameTa: "", houseNo: "", street: "" });
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const markedIds = new Set(myMarks.map((m) => m.house_id));

  // The other teams out this morning. The row chips name only these:
  // a team's own state is what the two tabs are for. (D104)
  const others = teams.filter((tm) => tm.id !== myTeamId);

  // Who has been to each house. Ids only — the mark itself never leaves
  // the team that gave it until everyone has finished. (D63)
  const beenByHouse = new Map<string, Set<string>>();
  for (const c of coverage) {
    const set = beenByHouse.get(c.house_id) ?? new Set<string>();
    set.add(c.judge_team_id);
    beenByHouse.set(c.house_id, set);
  }

  const needle = query.trim().toLowerCase();
  const matchesQuery = (h: House) =>
    !needle ||
    h.owner_name.toLowerCase().includes(needle) ||
    (h.owner_name_ta ?? "").toLowerCase().includes(needle) ||
    (h.house_no ?? "").toLowerCase().includes(needle) ||
    (h.street ?? "").toLowerCase().includes(needle);

  // Two lists, because a judge standing in a street wants one question
  // answered: which houses still need me? A house another team found and
  // marked is exactly that, and it was buried in one long list before.
  //
  // A house recorded as "no kolam" is settled — there is nothing left to
  // do with it — so it sits in Done rather than cluttering the to-do.
  const pendingHouses = houses.filter(
    (h) => !markedIds.has(h.id) && h.status !== "did_not_enter",
  );
  const doneHouses = houses.filter(
    (h) => markedIds.has(h.id) || h.status === "did_not_enter",
  );

  const shown = (tab === "pending" ? pendingHouses : doneHouses).filter(matchesQuery);
  const done = houses.filter((h) => markedIds.has(h.id)).length;

  if (!teamName) {
    return (
      <AppShell>
        <div className="p-4">
          <Card tone="warm">
            <p className="text-[14px] leading-relaxed">{t.judge.noTeam}</p>
          </Card>
        </div>
      </AppShell>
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
    setForm({ phone: "", name: "", nameTa: "", houseNo: "", street: form.street });
    router.push(`/judge/${result.id}`);
  }

  async function signOut() {
    await fetch("/api/auth/sign-out", { method: "POST" });
    window.location.assign("/login");
  }

  const locked = Boolean(submittedAt);
  // Where "the next house" goes. The judge should never have to pick one
  // out of a list of forty to get started.


  return (
    <AppShell>
      <HomeHeader
        crumb={t.rangoli.title}
        greeting={t.hub.greeting}
        name={name}
        role={`${t.hub.roleJudge} · ${teamName}`}
        event={t.hub.judgeBarTitle}
        dates={fill(t.hub.judgeBarSub, { n: outOf })}
        right={
          <p className="text-[11px] font-semibold leading-[1.3] text-[#F3C9A0]">
            {t.hub.totalLabel}
            <br />
            <b className="font-latin text-[19px] font-extrabold text-[#FFF3DF]">{houses.length}</b>{" "}
            {t.hub.housesUnit}
          </p>
        }
      />

      <div className="grain flex-1 px-4 pb-6 pt-4">
        {/* How far along am I. A judge had no way of knowing before. */}
        <section className="rounded-tile border border-line bg-card p-[14px] shadow-[0_1px_3px_#8E24200D]">
          <div className="flex items-baseline justify-between gap-3">
            <p>
              <span className="font-latin text-[30px] font-extrabold leading-none tracking-[-1.2px]">
                {done}
              </span>{" "}
              <span className="text-[13px] font-semibold text-muted">/ {houses.length}</span>
            </p>
            <p className="text-[13px] font-bold text-muted">{t.hub.judgeDone}</p>
          </div>
          <div className="mt-[11px] h-[11px] overflow-hidden rounded-full bg-line-soft">
            <i
              className="block h-full rounded-full bg-gradient-to-r from-gold to-maroon"
              style={{ width: `${houses.length ? (done / houses.length) * 100 : 0}%` }}
            />
          </div>
        </section>

        {locked ? (
          <Card tone="accent" className="mt-3">
            <StatusChip tone="done">{t.judge.submitted}</StatusChip>
            <p className="mt-2 text-[13px] leading-relaxed text-[#5C4A3E]">{t.judge.waitingOthers}</p>
            {/* Adding a house used to go through even after sending: the
                house landed on the shared list, the mark was refused, and
                it dropped out of the standings without a word. The
                database refuses both now (D73), so the way back is a
                person, and this line says who. */}
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#5C4A3E]">{t.judge.lockedAdd}</p>
          </Card>
        ) : pendingHouses.length === 0 && houses.length > 0 ? (
          <Card tone="good" className="mt-3">
            <h2 className="text-[15px] font-extrabold">{t.hub.judgeAllDone}</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-[#3D5744]">{t.hub.judgeAllDoneBody}</p>
          </Card>
        ) : null}

        {/* Two tabs, because a judge in a street has one question:
            which houses still need me? */}
        <div className="mt-[18px] flex gap-2">
          {(["pending", "done"] as const).map((key) => {
            const on = tab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`flex-1 rounded-[12px] border px-1.5 py-[11px] text-[13.5px] font-bold leading-[1.25] transition-colors ${
                  on
                    ? "border-maroon bg-maroon text-[#FFF3DF]"
                    : "border-field-line bg-card text-muted"
                }`}
              >
                <b className="block font-latin text-[19px] font-extrabold leading-[1.1]">
                  {key === "pending" ? pendingHouses.length : doneHouses.length}
                </b>
                {key === "pending" ? t.judge.tabPending : t.judge.tabDone}
              </button>
            );
          })}
        </div>

        <div className="relative mt-[11px]">
          <svg
            viewBox="0 0 24 24"
            width="17"
            height="17"
            fill="none"
            stroke="#8A7868"
            strokeWidth="2"
            aria-hidden="true"
            className="pointer-events-none absolute left-[13px] top-1/2 -translate-y-1/2"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.judge.searchHouse}
            aria-label={t.judge.searchHouse}
            className="h-12 w-full rounded-[12px] border border-field-line bg-field pl-10 pr-3.5 text-[15px] outline-none focus:border-maroon"
          />
        </div>

        <div className="mt-3 flex flex-col gap-[9px]">
          {shown.map((house) => {
            const mark = myMarks.find((m) => m.house_id === house.id);
            const been = beenByHouse.get(house.id) ?? new Set<string>();
            const noKolam = house.status === "did_not_enter";

            return (
              <Link
                key={house.id}
                href={`/judge/${house.id}`}
                className="flex items-center gap-3 rounded-card border border-line bg-card p-[13px] shadow-[0_1px_3px_#8E24200D] active:bg-tint-warm"
              >
                <span
                  className={`flex h-[46px] w-[46px] flex-none items-center justify-center rounded-[12px] font-latin text-[15px] font-extrabold ${
                    mark ? "bg-green-pale text-green" : "bg-rose-pale text-maroon"
                  }`}
                >
                  {house.house_no ? house.house_no : <IconHome size={20} />}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-bold leading-[1.25]">
                    {pickName(lang, house.owner_name, house.owner_name_ta)}
                  </span>
                  {house.street ? (
                    <span className="mt-0.5 block truncate text-[12.5px] text-muted">{house.street}</span>
                  ) : null}

                  {/* Who ELSE has been here. A tick is "that team has
                      marked this house" and nothing more — never their
                      mark.

                      The team's own chip used to sit in this row too,
                      and it said nothing: in the pending tab it was
                      always blank, in the completed tab always ticked.
                      The tab itself is the answer. Taking it out leaves
                      room for a fourth team's name on one line. (D104) */}
                  {!noKolam && others.length > 0 ? (
                    <span className="mt-[7px] flex flex-wrap gap-1.5">
                      {others.map((tm) => {
                        const ticked = been.has(tm.id);
                        return (
                          <span
                            key={tm.id}
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-[3px] text-[11px] font-bold ${
                              ticked
                                ? "border-[#C6E0CE] bg-green-pale text-green"
                                : "border-line bg-field text-muted"
                            }`}
                          >
                            {ticked ? (
                              <svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" aria-hidden="true">
                                <path d="m5 12.5 4.5 4.5L19 7" />
                              </svg>
                            ) : null}
                            {tm.name}
                          </span>
                        );
                      })}
                    </span>
                  ) : null}
                </span>

                {noKolam ? (
                  <StatusChip tone="quiet">{t.judge.noKolamShort}</StatusChip>
                ) : mark ? (
                  <span className="flex-none font-latin text-[22px] font-extrabold text-green">
                    {mark.mark}
                  </span>
                ) : (
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#C3B3A2" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true" className="flex-none">
                    <path d="m9 5 7 7-7 7" />
                  </svg>
                )}
              </Link>
            );
          })}

          {shown.length === 0 ? (
            <Card>
              <p className="text-[13.5px] text-muted">
                {tab === "pending" ? t.judge.nothingPending : t.judge.nothingDone}
              </p>
            </Card>
          ) : null}
        </div>

        {!locked && adding ? (
          <Card className="mt-3">
            {/* The mobile number is hidden for now (D60). Asking a
                stranger at their gate for a phone number before judging
                their kolam is a worse first sentence than it looked on
                paper. The column and every line that handles it are left
                in place, so bringing it back is uncommenting this block.
                Matching now rests on house number and owner name, and
                the near-match warning below still does its job. */}
            <input
              value={form.name}
              onChange={(e) => { setForm({ ...form, name: e.target.value, nameTa: "" }); setMatches(null); }}
              placeholder={t.judge.ownerName}
              aria-label={t.judge.ownerName}
              className="min-h-tap w-full rounded-field border border-field-line bg-field px-3 py-2.5 text-[15px]"
            />

            {/* Typed in English? Here is how it would be spelt in Tamil.
                Tap to keep it, edit it first, or leave it. (D109) */}
            <TamilName
              from={form.name}
              value={form.nameTa}
              onChange={(v) => setForm({ ...form, nameTa: v })}
            />

            <div className="mt-2 flex gap-2">
              <input
                value={form.houseNo}
                onChange={(e) => setForm({ ...form, houseNo: e.target.value })}
                placeholder={t.judge.houseNo}
                className="min-h-tap w-1/2 rounded-field border border-field-line bg-field px-3 py-2.5 text-[15px]"
              />
              <input
                value={form.street}
                onChange={(e) => setForm({ ...form, street: e.target.value })}
                placeholder={t.judge.street}
                className="min-h-tap w-1/2 rounded-field border border-field-line bg-field px-3 py-2.5 text-[15px]"
              />
            </div>

            {matches && matches.length > 0 ? (
              <div className="mt-3 rounded-field border border-[#E2CFB2] bg-[#FFFCF5] p-3">
                <p className="text-[13px] font-semibold text-[#8A5A10]">
                  {matches[0].certainty === "exact" ? t.judge.alreadyThere : t.judge.similarName}
                </p>
                <div className="mt-2 flex flex-col gap-1.5">
                  {matches.map((m) => (
                    <Link
                      key={m.id}
                      href={`/judge/${m.id}`}
                      className="flex min-h-tap items-center justify-between rounded-field bg-card px-3 py-2"
                    >
                      <span className="truncate text-[14px] font-semibold">
                        {m.house_no ? `${m.house_no} · ` : ""}{m.owner_name}
                      </span>
                      <span className="shrink-0 text-[12px] font-semibold text-maroon">{t.judge.openIt} →</span>
                    </Link>
                  ))}
                </div>
                {matches[0].certainty === "similar" ? (
                  <button
                    type="button"
                    onClick={create}
                    disabled={busy}
                    className="mt-2.5 min-h-tap w-full rounded-field border border-dashed border-gold px-3 py-2 text-[13px] font-semibold text-[#8A5A10]"
                  >
                    {t.judge.stillAdd}
                  </button>
                ) : null}
              </div>
            ) : null}

            {error ? (
              <p role="alert" className="mt-3 rounded-field border border-[#E7C9BE] bg-[#FDF2EE] px-3 py-2.5 text-[13px] text-[#8E2420]">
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

        {!locked && !adding && tab === "pending" ? (
          <button
            type="button"
            onClick={() => { setAdding(true); setMatches(null); }}
            className="mt-[13px] flex min-h-tap w-full items-center justify-center gap-2.5 rounded-card border-[1.6px] border-dashed border-field-line bg-[#FFFDF8] px-4 py-[15px] text-[14.5px] font-bold text-maroon"
          >
            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            {t.judge.addHouse}
          </button>
        ) : null}

        {!locked && houses.length > 0 ? (
          <div className="mt-5">
            <FinishButton
              left={pendingHouses.length}
              marked={done}
              disabled={pending}
              onDone={() => startTransition(() => router.refresh())}
            />
          </div>
        ) : null}
      </div>

      <HomeNav
        current="/judge"
        signOutLabel={t.nav.signOut}
        onSignOut={signOut}
        items={[
          { href: "/judge", label: t.judge.houses, icon: <IconHome size={20} /> },
          { href: "/results", label: t.nav.results, icon: <IconList size={20} /> },
          { href: "/account", label: t.nav.account, icon: <IconPerson size={20} /> },
        ]}
      />
    </AppShell>
  );
}

/**
 * Finish and send. One way only, and the last thing a team does.
 *
 * It used to say "after sending, your marks cannot be changed" and
 * nothing else - not how many houses were still unmarked, not what
 * leaving them would do. A team that pressed it at thirty of forty-two
 * sent nine streets up as judged by fewer teams than everybody assumed,
 * and nothing on any screen said so until the averages came out.
 *
 * So the question is asked with the number in it. It is not refused:
 * a team genuinely may not reach a house another team added behind
 * them, and refusing would stop the whole event while four people stand
 * in a lane arguing with a phone. What is refused is sending with
 * nothing marked at all, which is never anything but a mis-tap.
 */
function FinishButton({
  left,
  marked,
  disabled,
  onDone,
}: {
  left: number;
  marked: number;
  disabled: boolean;
  onDone: () => void;
}) {
  const { t } = useLang();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!confirming) {
    return (
      <GhostButton onClick={() => { setError(null); setConfirming(true); }} className="w-full">
        {t.judge.finish}
      </GhostButton>
    );
  }

  return (
    <Card tone="warm">
      {marked === 0 ? (
        <p className="text-[12.5px] font-semibold leading-relaxed text-[#8E2420]">
          {t.judge.finishNothing}
        </p>
      ) : (
        <>
          <p className="text-[13px] font-bold text-ink">
            {fill(t.judge.finishAsk, { n: marked })}
          </p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-[#5C4A3E]">
            {left > 0 ? fill(t.judge.finishLeft, { n: left }) : t.judge.finishWarn}
          </p>
        </>
      )}

      {error ? (
        <p role="alert" className="mt-2 text-[12px] font-semibold text-maroon">{error}</p>
      ) : null}

      <div className="mt-3 flex gap-2">
        <GhostButton onClick={() => setConfirming(false)} className="flex-1">
          {marked === 0 ? t.judge.goBack : t.admin.cancel}
        </GhostButton>
        {marked === 0 ? null : (
          <div className="flex-1">
            <PrimaryButton
              busy={busy}
              disabled={busy || disabled}
              onClick={async () => {
                setBusy(true);
                setError(null);
                const { submitTeam } = await import("./actions");
                const r = await submitTeam();
                setBusy(false);
                // It used to throw the answer away. A team that pressed
                // Finish and saw nothing happen would press it again.
                if ("error" in r) { setError(r.error); return; }
                onDone();
              }}
            >
              {t.judge.finishConfirm}
            </PrimaryButton>
          </div>
        )}
      </div>
    </Card>
  );
}
