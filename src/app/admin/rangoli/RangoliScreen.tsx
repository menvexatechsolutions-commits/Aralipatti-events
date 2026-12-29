"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useLang } from "@/i18n/LanguageProvider";
import { AdminShell } from "@/components/AdminShell";
import { Card, StatusChip, PlaceBadge, ProgressBar, PrimaryButton, Stepper } from "@/components/ui";
import type { BreakdownRow, JudgeRow, Standing, TeamProgress, TeamUsage, TiedHouse } from "./page";
import { publishRangoli, addJudgeTeam, renameJudgeTeam, removeJudgeTeam, reopenTeam, setTiebreak, clearTiebreak, setTieNumbering, fixMark, housesMarkedBy } from "./actions";
import { Card as UiCard, DashedButton, GhostButton } from "@/components/ui";

function fill(s: string, vars: Record<string, string | number>) {
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}

export default function RangoliScreen({
  progress,
  standings,
  ties,
  houses,
  places,
  queued,
  usage,
  breakdown,
  tied,
  judges,
  numbering,
  outOf,
}: {
  judges: JudgeRow[];
  progress: TeamProgress[];
  standings: Standing[];
  ties: { place: number }[];
  houses: number;
  places: number;
  queued: number;
  usage: TeamUsage[];
  breakdown: BreakdownRow[];
  tied: TiedHouse[];
  numbering: "skip" | "dense";
  /** What the judges marked out of. (D106) */
  outOf: number;
}) {
  const { t } = useLang();
  const [sent, setSent] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  /**
   * How far down the list goes public. Null is the whole of it, which
   * is what the button did before and is still the default. A number
   * stops the public page at that place. Decided at the press, because
   * the prize count is decided on the morning. (D105)
   */
  const [cut, setCut] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const done = progress.filter((p) => p.submitted_at).length;
  const allIn = progress.length > 0 && done === progress.length;

  // The top N take prizes; everyone else who made a kolam takes the small
  // gift. One list, one cut line, no second sheet. (D58)
  const winners = standings.filter((h) => h.place <= places);
  const gifts = standings.filter((h) => h.place > places);

  // Houses that fewer than every team reached. Each row already says
  // "of 3 teams" (D30), but on a list of forty nobody reads forty rows,
  // and the admin is reading this with a crowd waiting. Counted once,
  // above the button, before it is pressed. The usual cause is a house
  // added late by one team after another had already finished - the
  // admin can reopen that team if there is still time. (D104)
  const short = standings.filter((h) => Number(h.teams_counted) < progress.length);
  const shortWinners = short.filter((h) => h.place <= places).length;

  // Which team is missing from which house. The breakdown already holds
  // a row per house per team, with a null mark where that team never
  // came, so naming them costs nothing. A warning that says "four houses
  // are short" sends the admin hunting; one that says "Team c has not
  // seen RH-1 or RH-5" can be acted on in a phone call. (D104)
  const missingBy = new Map<string, string[]>();
  for (const r of breakdown) {
    if (r.mark !== null) continue;
    const list = missingBy.get(r.team_name) ?? [];
    list.push(r.house_no ? `${r.house_no} \u00b7 ${r.owner_name}` : r.owner_name);
    missingBy.set(r.team_name, list);
  }

  async function send() {
    setError(null);
    setSent(null);
    const r = await publishRangoli(cut);
    setConfirming(false);
    if ("error" in r) { setError(r.error); return; }
    setSent(
      r.written === 0
        ? t.rangoli.alreadyDone
        : fill(t.rangoli.published, { n: r.written, places: r.places }),
    );
  }

  return (
    <AdminShell
      title={t.rangoli.title}
      back="/admin"
      sub={fill(t.rangoli.houses, { n: houses })}
    >
      <JudgeTeams usage={usage} judges={judges} />

      <FixMark teams={progress} outOf={outOf} />

      {/* Where each team is. Counts only — never a mark. */}
      <section className="mt-4">
        <h2 className="text-[13px] font-bold text-ink">{t.rangoli.progress}</h2>
        <p className="mt-0.5 text-[11.5px] text-muted">{t.rangoli.whyHidden}</p>

        <div className="mt-2">
          <ProgressBar value={done} max={progress.length || 1} tone="green" />
          <p className="mt-1 text-[11.5px] text-muted">
            {fill(t.rangoli.teamsDone, { done, all: progress.length })}
          </p>
        </div>

        <div className="mt-3 space-y-2">
          {progress.map((p) => (
            <Card key={p.team_id} tone={p.submitted_at ? "good" : "plain"}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[14px] font-bold text-ink">{p.team_name}</p>
                  <p className="text-[12px] text-muted">{fill(t.rangoli.marked, { n: p.marked })}</p>
                </div>
                <StatusChip tone={p.submitted_at ? "done" : "waiting"}>
                  {p.submitted_at ? t.rangoli.sent : t.rangoli.judging}
                </StatusChip>
              </div>

              {/* Finish-and-send had no undo at all. A judge who pressed
                  it at ten with three streets left was finished for the
                  day. Reopening asks for a reason because it goes in the
                  audit log, and because saying it out loud is the check
                  on it. (D74) */}
              {p.submitted_at && queued === 0 ? (
                <Reopen teamId={p.team_id} teamName={p.team_name} />
              ) : null}
            </Card>
          ))}
        </div>
      </section>

      {/* The averages. Nothing here until the last team has sent. */}
      <section className="mt-6">
        <h2 className="text-[13px] font-bold text-ink">{t.rangoli.standings}</h2>

        {!allIn ? (
          <Card tone="warm" className="mt-2">
            <p className="text-[13px] text-ink">{t.rangoli.waitingAll}</p>
          </Card>
        ) : standings.length === 0 ? (
          <Card className="mt-2">
            <p className="text-[13px] text-muted">{t.rangoli.noneYet}</p>
          </Card>
        ) : (
          <>
            {/* A warning used to be all there was: told there is a
                problem, with a crowd waiting and nothing to do about
                it. Three answers now, and the admin picks. (D84) */}
            <Ties rows={tied} numbering={numbering} prizePlaces={places} />

            <div className="mt-2 space-y-2">
              {winners.map((h) => (
                <HouseRow key={h.house_id} h={h} label={fill(t.rangoli.ofTeams, { n: h.teams_counted })} />
              ))}
            </div>

            <Breakdown rows={breakdown} />

            {/* One press. The admin is looking at the standings and the
                tie warnings on this very screen, so the press is the
                check — walking to the approval queue to confirm a list
                they just read was a second walk, not a second pair of
                eyes. (D69) */}
            <Card tone="warm" className="mt-3">
              <p className="text-[12.5px] leading-relaxed text-[#5C4A3E]">
                {fill(t.rangoli.publishWhat, { n: places, all: standings.length })}
              </p>
              {queued > 0 ? (
                <p className="mt-1 text-[11.5px] text-muted">
                  {fill(t.rangoli.alreadyPublished, { n: queued })}
                </p>
              ) : null}

              {short.length > 0 ? (
                <p className="mt-2 rounded-field border border-[#E2CFB2] bg-[#FFFCF5] px-3 py-2.5 text-[11.5px] font-semibold leading-relaxed text-[#8A5A10]">
                  {fill(t.rangoli.shortHouses, {
                    n: short.length,
                    teams: progress.length,
                    prize: shortWinners,
                  })}
                  {[...missingBy.entries()].map(([team, list]) => (
                    <span key={team} className="mt-1.5 block font-normal text-[#6B5340]">
                      <b className="font-bold">{team}</b>
                      {" \u2014 "}
                      {list.join(", ")}
                    </span>
                  ))}
                </p>
              ) : null}

              {confirming ? (
                <>
                  {/* Whole list, or down to a place and no further. */}
                  <p className="mt-3 text-[11.5px] font-bold text-muted">
                    {t.rangoli.howFar}
                  </p>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setCut(null)}
                      aria-pressed={cut === null}
                      className={`min-h-tap rounded-btn border px-2 text-[12.5px] font-bold leading-tight ${
                        cut === null
                          ? "border-maroon bg-maroon text-[#FFF3DF]"
                          : "border-field-line bg-field text-[#5C4A3E]"
                      }`}
                    >
                      {fill(t.rangoli.wholeList, { n: standings.length })}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCut((c) => c ?? Math.min(places, standings.length))}
                      aria-pressed={cut !== null}
                      className={`min-h-tap rounded-btn border px-2 text-[12.5px] font-bold leading-tight ${
                        cut !== null
                          ? "border-maroon bg-maroon text-[#FFF3DF]"
                          : "border-field-line bg-field text-[#5C4A3E]"
                      }`}
                    >
                      {t.rangoli.uptoHere}
                    </button>
                  </div>

                  {cut !== null ? (
                    <div className="mt-2 rounded-field border border-field-line bg-field px-3 py-2.5">
                      <Stepper value={cut} onChange={(v) => setCut(v ?? 1)} min={1} max={standings.length} fallback={places} />
                      <p className="mt-1.5 text-center text-[11.5px] leading-relaxed text-muted">
                        {fill(t.rangoli.uptoWhat, { n: cut, rest: standings.length - cut })}
                      </p>
                    </div>
                  ) : null}

                  <p className="mt-3 rounded-field border border-[#E2CFB2] bg-[#FFFCF5] px-3 py-2.5 text-[12px] font-semibold leading-relaxed text-[#8A5A10]">
                    {ties.length > 0
                      ? t.rangoli.publishWarnTie
                      : fill(t.rangoli.publishWarn, { n: Math.min(places, winners.length, cut ?? standings.length), all: cut ?? standings.length })}
                  </p>
                  <div className="mt-3 flex gap-2">
                    <GhostButton onClick={() => setConfirming(false)} className="flex-1">
                      {t.admin.cancel}
                    </GhostButton>
                    <div className="flex-1">
                      <PrimaryButton onClick={send}>{t.rangoli.publishConfirm}</PrimaryButton>
                    </div>
                  </div>
                </>
              ) : (
                <div className="mt-3">
                  <PrimaryButton onClick={() => { setSent(null); setError(null); setConfirming(true); }}>
                    {fill(t.rangoli.publish, { n: standings.length })}
                  </PrimaryButton>
                </div>
              )}

              {sent ? (
                <p className="mt-2 text-[12px] font-semibold text-green">{sent}</p>
              ) : null}
              {error ? (
                <p role="alert" className="mt-2 text-[12px] font-semibold text-maroon">{error}</p>
              ) : null}
            </Card>

            {/* Everyone else who made a kolam. A list to read from while
                handing out the small gift — never a result, never public. */}
            {gifts.length > 0 ? (
              <section className="mt-6">
                <h2 className="text-[13px] font-bold text-ink">{t.rangoli.giftList}</h2>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">
                  {fill(t.rangoli.giftListSub, { n: gifts.length })}
                </p>
                <div className="mt-2 space-y-2">
                  {gifts.map((h) => (
                    <HouseRow
                      key={h.house_id}
                      h={h}
                      label={fill(t.rangoli.ofTeams, { n: h.teams_counted })}
                      quiet
                    />
                  ))}
                </div>
              </section>
            ) : null}
          </>
        )}
      </section>
    </AdminShell>
  );
}

function HouseRow({
  h,
  label,
  quiet = false,
}: {
  h: Standing;
  label: string;
  quiet?: boolean;
}) {
  return (
    <Card>
      <div className="flex items-center gap-3">
        {quiet ? (
          <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-[#F3EADB] text-[11.5px] font-bold tabular-nums text-[#6F5D4E]">
            {h.place}
          </span>
        ) : (
          <PlaceBadge place={h.place} />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-bold text-ink">
            {h.owner_name}
            {h.house_no ? <span className="font-normal text-muted"> · {h.house_no}</span> : null}
          </p>
          {/* D30: how many teams this average is over, always in sight, so
              a house judged by three is never read as though four teams
              agreed on it. */}
          <p className="text-[11.5px] text-muted">{label}</p>
        </div>
        <p className={`text-[17px] font-bold tabular-nums ${quiet ? "text-[#6F5D4E]" : "text-maroon"}`}>
          {h.average}
        </p>
      </div>
    </Card>
  );
}

/**
 * How many teams go out, decided on the morning.
 *
 * Removing one is the part that matters: the averages stay shut until
 * every team on this list has finished, so a team that exists and never
 * walks the village holds up the whole result. The database refuses to
 * remove a team that has marked anything or has somebody signed in to
 * it, and says which — so the only thing that can go is a team that was
 * never used, which is exactly the one you want to go.
 */
function JudgeTeams({ usage, judges }: { usage: TeamUsage[]; judges: JudgeRow[] }) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<{ ok: true } | { error: string }>) {
    setError(null);
    const r = await fn();
    if ("error" in r) setError(r.error);
    return r;
  }

  return (
    <UiCard className="mt-4">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <div>
          <p className="text-[13.5px] font-bold text-ink">{t.rangoli.teams}</p>
          <p className="mt-0.5 text-[11.5px] text-muted">
            {fill(t.rangoli.teamsSub, { n: usage.length })}
          </p>
        </div>
        <span className="shrink-0 text-[11.5px] font-semibold text-maroon">
          {open ? t.rangoli.hideMarks : t.rangoli.seeMarks}
        </span>
      </button>

      {open ? (
        <div className="mt-3 border-t border-line pt-3">
          {error ? (
            <p role="alert" className="mb-3 rounded-field border border-[#E7C9BE] bg-[#FDF2EE] px-3 py-2.5 text-[12px] leading-relaxed text-[#8E2420]">
              {error}
            </p>
          ) : null}

          <div className="flex flex-col gap-2">
            {usage.map((tm) => (
              <div key={tm.id} className="rounded-field border border-line bg-[#FDFAF4] px-3 py-2.5">
                {editing?.id === tm.id ? (
                  <div className="flex gap-2">
                    <input
                      value={editing.name}
                      onChange={(e) => setEditing({ id: tm.id, name: e.target.value })}
                      className="min-h-tap w-full rounded-field border border-field-line bg-card px-3 text-[14px]"
                      autoFocus
                    />
                    <GhostButton
                      onClick={async () => {
                        const r = await run(() => renameJudgeTeam(tm.id, editing.name));
                        if ("ok" in r) setEditing(null);
                      }}
                    >
                      {t.rangoli.save}
                    </GhostButton>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-bold text-ink">{tm.name}</p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                          {fill(t.rangoli.teamMarks, { n: tm.marks })}
                          {tm.submitted_at ? ` · ${t.rangoli.sent}` : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-2">
                        <button
                          type="button"
                          onClick={() => setEditing({ id: tm.id, name: tm.name })}
                          className="text-[11px] font-semibold text-maroon underline"
                        >
                          {t.rangoli.rename}
                        </button>
                        {tm.removable ? (
                          <button
                            type="button"
                            onClick={() => run(() => removeJudgeTeam(tm.id))}
                            className="text-[11px] font-semibold text-muted underline"
                          >
                            {t.rangoli.remove}
                          </button>
                        ) : null}
                      </div>
                    </div>
                    {/* Why this one cannot go, said before it is tried. */}
                    {!tm.removable ? (
                      <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">
                        {tm.marks > 0 ? t.rangoli.cannotRemoveMarks : t.rangoli.cannotRemoveStaffed}
                      </p>
                    ) : null}

                    <TeamMembers
                      teamId={tm.id}
                      teamName={tm.name}
                      judges={judges}
                      allTeams={usage}
                      onError={setError}
                    />
                  </>
                )}
              </div>
            ))}
          </div>

          <div className="mt-3 flex gap-2">
            <input
              value={adding}
              onChange={(e) => setAdding(e.target.value)}
              placeholder={t.rangoli.newTeamName}
              aria-label={t.rangoli.newTeamName}
              className="min-h-tap w-full rounded-field border border-field-line bg-field px-3 text-[14px]"
            />
          </div>
          <div className="mt-2">
            <DashedButton
              onClick={async () => {
                const r = await run(() => addJudgeTeam(adding));
                if ("ok" in r) setAdding("");
              }}
            >
              + {t.rangoli.addTeam}
            </DashedButton>
          </div>

          <p className="mt-2.5 text-[10.5px] leading-relaxed text-muted">{t.rangoli.teamsWhy}</p>
        </div>
      ) : null}
    </UiCard>
  );
}

/**
 * Who walks with this team.
 *
 * A judge is not a rank. It is somebody holding a sheet for one of the
 * teams, and who holds which sheet is settled on the morning, by the
 * admin, standing beside them. So it is done here, where the teams are
 * made, rather than on an accounts screen somewhere else.
 *
 * Nothing is typed. The admin picks a name from the list and presses
 * once. Names are the thing people get wrong under pressure, and a
 * mistyped one here would make a second account for somebody who already
 * had one. The list says which team each person is in now, so nobody is
 * taken out of a team without it being on screen first.
 *
 * Somebody with no account at all is still made on the people screen -
 * that needs a phone number and hands back a PIN, which is a different
 * job from arranging teams on the morning. The link is right here.
 */
function TeamMembers({
  teamId,
  teamName,
  judges,
  allTeams,
  onError,
}: {
  teamId: string;
  teamName: string;
  judges: JudgeRow[];
  allTeams: TeamUsage[];
  onError: (message: string | null) => void;
}) {
  const { t } = useLang();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState("");

  const mine = judges.filter((j) => j.judge_team_id === teamId);
  const others = judges.filter((j) => j.judge_team_id !== teamId);
  const teamNames = new Map(allTeams.map((x) => [x.id, x.name]));

  /** "Bala - organiser - now in Team B", so a move is never a surprise,
      and the admin can see they are about to take the rope-pulling man
      off whatever he was already doing. */
  function describe(j: JudgeRow, withTeam = true): string {
    const role =
      j.role === "admin"
        ? t.hub.roleAdmin
        : j.role === "organiser"
          ? t.hub.roleOrganiser
          : t.hub.roleJudge;
    const where = withTeam && j.judge_team_id ? (teamNames.get(j.judge_team_id) ?? "") : "";
    const tail = where ? fill(t.rangoli.nowIn, { team: where }) : "";
    return [j.full_name, role, tail].filter(Boolean).join(" · ");
  }

  /** Taking somebody off a team. Not offered for a person whose only
      role is judge: with no team they could sign in and do nothing. */
  async function takeOff(id: string) {
    setBusy(true);
    onError(null);
    const r = await fetch("/api/admin/judge-team", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ profile_id: id, team_id: null }),
    });
    const body = await r.json().catch(() => null);
    setBusy(false);
    if (!r.ok || !body?.ok) {
      onError(
        body?.error === "would_strand"
          ? fill(t.rangoli.wouldStrand, { team: String(body.team ?? ""), n: Number(body.marks ?? 0) })
          : t.rangoli.moveFailed,
      );
      return;
    }
    router.refresh();
  }

  async function move() {
    if (!picked) return;
    setBusy(true);
    onError(null);
    const r = await fetch("/api/admin/judge-team", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ profile_id: picked, team_id: teamId }),
    });
    const body = await r.json().catch(() => null);
    setBusy(false);

    if (!r.ok || !body?.ok) {
      onError(
        body?.error === "would_strand"
          ? fill(t.rangoli.wouldStrand, { team: String(body.team ?? ""), n: Number(body.marks ?? 0) })
          : t.rangoli.moveFailed,
      );
      return;
    }

    setPicked("");
    router.refresh();
  }

  return (
    <div className="mt-2 border-t border-[#EEDFC8] pt-2">
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 flex-1 text-[11px] leading-relaxed text-muted">
          {mine.length ? mine.map((j) => j.full_name).join(", ") : t.rangoli.noMembers}
        </p>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="shrink-0 text-[11px] font-semibold text-maroon underline"
        >
          {open ? t.rangoli.doneMembers : t.rangoli.manageMembers}
        </button>
      </div>

      {open ? (
        <div className="mt-2.5">
          {others.length ? (
            <>
              <p className="text-[11px] font-bold text-ink">{t.rangoli.moveInto}</p>
              {/* The picker gets its own row. Beside a long Tamil button
                  label it would be squeezed to a chevron. */}
              <div className="mt-1.5 flex flex-col gap-2">
                <select
                  value={picked}
                  onChange={(e) => setPicked(e.target.value)}
                  aria-label={t.rangoli.moveInto}
                  className="min-h-tap w-full rounded-field border border-field-line bg-field px-3 text-[14px]"
                >
                  <option value="">{t.rangoli.pickJudge}</option>
                  {others.map((j) => (
                    <option key={j.id} value={j.id}>
                      {describe(j)}
                    </option>
                  ))}
                </select>
                <GhostButton disabled={busy || !picked} onClick={move}>
                  {fill(t.rangoli.moveHere, { team: teamName })}
                </GhostButton>
              </div>
            </>
          ) : (
            <p className="text-[11px] leading-relaxed text-muted">{t.rangoli.everyoneHere}</p>
          )}

          {/* Who is on it now, each with a way off. */}
          {mine.length ? (
            <div className="mt-2.5">
              <p className="text-[11px] font-bold text-ink">{t.rangoli.onThisTeam}</p>
              <div className="mt-1.5 flex flex-col gap-1.5">
                {mine.map((j) => (
                  <div
                    key={j.id}
                    className="flex items-center justify-between gap-3 rounded-field border border-field-line bg-card px-3 py-2"
                  >
                    <span className="min-w-0 flex-1 truncate text-[12.5px] font-bold text-ink">
                      {describe(j, false)}
                    </span>
                    {j.role === "judge" ? null : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => takeOff(j.id)}
                        className="shrink-0 text-[11px] font-semibold text-muted underline disabled:opacity-60"
                      >
                        {t.rangoli.takeOff}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <Link
            href="/admin/people"
            className="mt-2.5 block text-[11px] font-semibold text-maroon underline"
          >
            {t.rangoli.newPerson}
          </Link>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Reopening a team. Two presses and a reason, because it un-does
 * something a judge was told was final.
 */
function Reopen({ teamId, teamName }: { teamId: string; teamName: string }) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (done) {
    return (
      <p className="mt-2 border-t border-[#EEDFC8] pt-2 text-[12px] font-semibold text-maroon">
        {t.rangoli.reopened}
      </p>
    );
  }

  if (!open) {
    return (
      <div className="mt-2 border-t border-[#EEDFC8] pt-2">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="text-[12px] font-bold text-maroon"
        >
          {t.rangoli.reopen}
        </button>
      </div>
    );
  }

  return (
    <div className="mt-2 border-t border-[#EEDFC8] pt-2.5">
      <p className="text-[12px] leading-relaxed text-[#5C4A3E]">
        {fill(t.rangoli.reopenAsk, { team: teamName })}
      </p>
      <input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder={t.rangoli.reopenWhy}
        className="mt-2 h-11 w-full rounded-field border border-field-line bg-field px-3 text-[13px] outline-none focus:border-maroon"
      />
      {error ? <p className="mt-1.5 text-[12px] font-semibold text-maroon">{error}</p> : null}
      <div className="mt-2 flex gap-2">
        <GhostButton
          onClick={async () => {
            setError(null);
            const r = await reopenTeam(teamId, reason);
            if ("error" in r) { setError(r.error); return; }
            setDone(true);
          }}
        >
          {t.rangoli.reopenDo}
        </GhostButton>
        <button
          type="button"
          onClick={() => { setOpen(false); setReason(""); setError(null); }}
          className="h-11 px-3 text-[12.5px] font-semibold text-muted"
        >
          {t.admin.cancel}
        </button>
      </div>
    </div>
  );
}

/**
 * Who gave what.
 *
 * The admin saw an average and a team count and nothing else, which is
 * no help in the one case where it matters: a team that scored a house
 * far away from everyone else. This is the check before a name is read
 * out loud. It is the admin's alone — the village sees the average and
 * the order, never a team's mark (D76).
 */
function Breakdown({ rows }: { rows: BreakdownRow[] }) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);

  if (rows.length === 0) return null;

  const teams = [...new Map(rows.map((r) => [r.team_id, r.team_name])).entries()];
  const houses = [...new Map(rows.map((r) => [r.house_id, r])).values()].sort(
    (a, b) => a.place - b.place,
  );
  const markOf = new Map(rows.map((r) => [`${r.house_id}:${r.team_id}`, r.mark]));

  return (
    <UiCard className="mt-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between text-left"
      >
        <span className="text-[13px] font-bold text-ink">{t.rangoli.breakdown}</span>
        <span className="text-[12px] font-semibold text-maroon">
          {open ? t.rangoli.hideMarks : t.rangoli.seeMarks}
        </span>
      </button>
      <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{t.rangoli.breakdownSub}</p>

      {open ? (
        <div className="mt-2.5 overflow-x-auto">
          <table className="w-full border-collapse text-[12px]">
            <thead>
              <tr className="border-b border-[#EEDFC8] text-left text-[10.5px] uppercase tracking-[0.4px] text-muted">
                <th className="py-1.5 pr-2 font-semibold">#</th>
                <th className="py-1.5 pr-2 font-semibold">{t.rangoli.standings}</th>
                {teams.map(([id, name]) => (
                  <th key={id} className="py-1.5 pr-2 text-right font-semibold">{name}</th>
                ))}
                <th className="py-1.5 text-right font-semibold">{t.rangoli.average}</th>
              </tr>
            </thead>
            <tbody>
              {houses.map((h) => {
                const given = teams.map(([id]) => markOf.get(`${h.house_id}:${id}`) ?? null);
                const got = given.filter((m): m is number => m !== null);
                // A mark far from the others is the thing worth seeing.
                const spread = got.length > 1 ? Math.max(...got) - Math.min(...got) : 0;
                return (
                  <tr key={h.house_id} className="border-b border-[#F3E9D8] last:border-b-0">
                    <td className="py-1.5 pr-2 tabular-nums text-muted">{h.place}</td>
                    <td className="py-1.5 pr-2">
                      <span className="font-semibold text-ink">{h.owner_name}</span>
                      {h.house_no ? <span className="text-muted"> · {h.house_no}</span> : null}
                    </td>
                    {given.map((m, i) => (
                      <td
                        key={i}
                        className={`py-1.5 pr-2 text-right tabular-nums ${
                          m === null ? "text-muted" : "text-ink"
                        }`}
                      >
                        {m === null ? "—" : m}
                      </td>
                    ))}
                    <td className="py-1.5 text-right font-bold tabular-nums text-maroon">
                      {h.average}
                      {spread >= 25 ? (
                        <span className="ml-1 text-[10px] font-bold text-[#B4553F]">!</span>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-2 text-[11px] leading-relaxed text-muted">{t.rangoli.spreadNote}</p>
        </div>
      ) : null}
    </UiCard>
  );
}

/**
 * Settling the ties.
 *
 * Grouped by average, because that is what a tie is. Each group gets
 * three answers: share the place with the next house 3rd, share it with
 * the next house 2nd, or split it and say who is first.
 *
 * The numbering is one choice for the whole list - 1,1,3 in one place
 * and 1,1,2 in another is not a list anybody can read - so it sits above
 * the groups rather than inside one.
 */
function Ties({
  rows,
  numbering,
  prizePlaces,
}: {
  rows: TiedHouse[];
  numbering: "skip" | "dense";
  prizePlaces: number;
}) {
  const { t } = useLang();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (rows.length === 0) return null;

  const groups = [...new Map(rows.map((r) => [String(r.average), [] as TiedHouse[]])).keys()]
    .map((avg) => ({ avg, houses: rows.filter((r) => String(r.average) === avg) }))
    .sort((a, b) => a.houses[0].place - b.houses[0].place);

  async function run(fn: () => Promise<{ ok: true } | { error: string }>) {
    setBusy(true);
    setError(null);
    const r = await fn();
    setBusy(false);
    if ("error" in r) setError(r.error);
  }

  return (
    <Card tone="accent" className="mt-2">
      <p className="text-[13px] font-bold text-maroon">{t.rangoli.tieTitle}</p>
      <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#5C4A3E]">{t.rangoli.tieSub}</p>

      {/* How the numbers run when a place is shared. */}
      <div className="mt-2.5 border-t border-[#E2CFB2] pt-2.5">
        <p className="text-[11.5px] font-semibold text-muted">{t.rangoli.tieNumbering}</p>
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          {(["skip", "dense"] as const).map((m) => (
            <button
              key={m}
              type="button"
              disabled={busy}
              onClick={() => run(() => setTieNumbering(m))}
              className={`rounded-btn border px-2 py-2 text-[11.5px] font-bold leading-tight ${
                numbering === m
                  ? "border-maroon bg-maroon text-[#FFF3DF]"
                  : "border-[#E2CFB2] bg-white text-ink"
              }`}
            >
              {m === "skip" ? t.rangoli.tieSkip : t.rangoli.tieDense}
            </button>
          ))}
        </div>
      </div>

      {groups.map((g) => {
        const settled = g.houses.some((h) => h.tiebreak !== null);
        const inPrizes = g.houses[0].place <= prizePlaces;
        return (
          <div key={g.avg} className="mt-3 border-t border-[#E2CFB2] pt-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-[12.5px] font-bold text-ink">
                {fill(t.rangoli.tieGroup, { n: g.houses.length, avg: g.avg })}
              </p>
              {inPrizes ? (
                <StatusChip tone="waiting">{t.rangoli.tieInPrizes}</StatusChip>
              ) : null}
            </div>

            <ol className="mt-1.5 flex flex-col gap-1">
              {g.houses.map((h) => (
                <li key={h.house_id} className="flex items-center gap-2 text-[12.5px]">
                  <span className="w-6 shrink-0 text-right font-bold tabular-nums text-maroon">
                    {h.place}
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    {h.owner_name}
                    {h.house_no ? <span className="text-muted"> · {h.house_no}</span> : null}
                  </span>
                </li>
              ))}
            </ol>

            {settled ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => run(() => clearTiebreak(g.houses.map((h) => h.house_id)))}
                className="mt-2 w-full rounded-btn border border-[#E2CFB2] bg-white py-2 text-[11.5px] font-bold text-maroon"
              >
                {t.rangoli.tieUnsplit}
              </button>
            ) : (
              <>
                <p className="mt-2 text-[11px] text-muted">{t.rangoli.tieSplitHint}</p>
                <div className="mt-1.5 flex flex-col gap-1.5">
                  {g.houses.map((h) => (
                    <button
                      key={h.house_id}
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        // The one tapped goes first; the rest keep the
                        // order they are already shown in, so one tap
                        // settles a two-house tie and the common case
                        // takes one press.
                        run(() =>
                          setTiebreak([
                            h.house_id,
                            ...g.houses.filter((o) => o.house_id !== h.house_id).map((o) => o.house_id),
                          ]),
                        )
                      }
                      className="rounded-btn border border-[#E2CFB2] bg-white py-2 text-[11.5px] font-bold text-ink"
                    >
                      {fill(t.rangoli.tieMakeFirst, { name: h.owner_name })}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        );
      })}

      {error ? <p className="mt-2 text-[12px] font-semibold text-maroon">{error}</p> : null}
    </Card>
  );
}


/**
 * Putting one mark right.
 *
 * A judge team cannot change a mark it has given, so this is where a
 * mis-tap at a gate ends up: the team rings, and the admin corrects
 * it here. Shut by default, because it should be rare.
 *
 * Pick the team, pick one of the houses that team has marked, type the
 * new mark and the reason. The old mark is not shown until the change
 * goes through, and then only for the one house - correcting a figure
 * is not a reason to open the whole sheet before the teams have
 * finished. Every change is written to the audit trail with the
 * admin's name. (D108)
 */
function FixMark({
  teams,
  outOf,
}: {
  teams: TeamProgress[];
  outOf: number;
}) {
  const { t } = useLang();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [teamId, setTeamId] = useState("");
  const [houses, setHouses] = useState<{ house_id: string; house_no: string | null; owner_name: string; street: string | null }[]>([]);
  const [houseId, setHouseId] = useState("");
  const [mark, setMark] = useState("");
  const [why, setWhy] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function pickTeam(id: string) {
    setTeamId(id);
    setHouseId("");
    setHouses([]);
    setError(null);
    setDone(null);
    if (!id) return;
    const r = await housesMarkedBy(id);
    if ("error" in r) { setError(r.error); return; }
    setHouses(r.houses);
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-3 w-full rounded-card border border-line bg-card px-4 py-3 text-left"
      >
        <p className="text-[13px] font-bold text-ink">{t.rangoli.fixMark}</p>
        <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{t.rangoli.fixMarkSub}</p>
      </button>
    );
  }

  return (
    <UiCard className="mt-3">
      <p className="text-[13px] font-bold text-ink">{t.rangoli.fixMark}</p>
      <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{t.rangoli.fixMarkSub}</p>

      <select
        value={teamId}
        onChange={(e) => pickTeam(e.target.value)}
        aria-label={t.rangoli.fixTeam}
        className="min-h-tap mt-3 w-full rounded-field border border-field-line bg-field px-3 text-[14px]"
      >
        <option value="">{t.rangoli.fixTeam}</option>
        {teams.map((tm) => (
          <option key={tm.team_id} value={tm.team_id}>
            {tm.team_name}
          </option>
        ))}
      </select>

      {teamId ? (
        houses.length === 0 ? (
          <p className="mt-2 text-[12px] text-muted">{t.rangoli.fixNoHouses}</p>
        ) : (
          <select
            value={houseId}
            onChange={(e) => { setHouseId(e.target.value); setDone(null); setError(null); }}
            aria-label={t.rangoli.fixHouse}
            className="min-h-tap mt-2 w-full rounded-field border border-field-line bg-field px-3 text-[14px]"
          >
            <option value="">{t.rangoli.fixHouse}</option>
            {houses.map((h) => (
              <option key={h.house_id} value={h.house_id}>
                {h.house_no ? `${h.house_no} \u00b7 ${h.owner_name}` : h.owner_name}
              </option>
            ))}
          </select>
        )
      ) : null}

      {houseId ? (
        <>
          <div className="mt-2 flex items-center gap-2">
            <input
              value={mark}
              onChange={(e) => {
                const n = e.target.value.replace(/\D/g, "").slice(0, 3);
                if (n === "" || Number(n) <= outOf) setMark(n);
              }}
              inputMode="numeric"
              placeholder={t.rangoli.fixNewMark}
              aria-label={t.rangoli.fixNewMark}
              className="min-h-tap w-[110px] rounded-field border border-field-line bg-field px-3 text-center font-latin text-[20px] font-bold"
            />
            <span className="font-latin text-[14px] font-bold text-muted">/ {outOf}</span>
          </div>

          <textarea
            value={why}
            onChange={(e) => setWhy(e.target.value)}
            rows={2}
            placeholder={t.rangoli.fixWhy}
            aria-label={t.rangoli.fixWhy}
            className="mt-2 w-full rounded-field border border-field-line bg-field px-3 py-2 text-[13.5px]"
          />
        </>
      ) : null}

      {error ? (
        <p role="alert" className="mt-2 text-[12px] font-semibold text-maroon">{error}</p>
      ) : null}
      {done ? (
        <p className="mt-2 text-[12px] font-semibold text-green">{done}</p>
      ) : null}

      <div className="mt-3 flex gap-2">
        <GhostButton
          onClick={() => { setOpen(false); setTeamId(""); setHouseId(""); setMark(""); setWhy(""); setError(null); setDone(null); }}
          className="flex-1"
        >
          {t.admin.cancel}
        </GhostButton>
        <div className="flex-1">
          <PrimaryButton
            busy={busy}
            disabled={busy || !houseId || mark === "" || !why.trim()}
            onClick={async () => {
              setBusy(true);
              setError(null);
              setDone(null);
              const r = await fixMark(houseId, teamId, Number(mark), why);
              setBusy(false);
              if ("error" in r) { setError(r.error); return; }
              setDone(fill(t.rangoli.fixDone, { house: r.house, team: r.team, was: r.was, now: r.now }));
              setHouseId("");
              setMark("");
              setWhy("");
              router.refresh();
            }}
          >
            {t.rangoli.fixDo}
          </PrimaryButton>
        </div>
      </div>
    </UiCard>
  );
}
