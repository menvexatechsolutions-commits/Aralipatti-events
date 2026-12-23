"use client";

import { useState } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { AdminShell } from "@/components/AdminShell";
import { Card, StatusChip, PlaceBadge, ProgressBar, PrimaryButton } from "@/components/ui";
import type { Standing, TeamProgress } from "./page";
import { publishRangoli } from "./actions";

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
}: {
  progress: TeamProgress[];
  standings: Standing[];
  ties: { place: number }[];
  houses: number;
  places: number;
  queued: number;
}) {
  const { t } = useLang();
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const done = progress.filter((p) => p.submitted_at).length;
  const allIn = progress.length > 0 && done === progress.length;

  // The top N take prizes; everyone else who made a kolam takes the small
  // gift. One list, one cut line, no second sheet. (D58)
  const winners = standings.filter((h) => h.place <= places);
  const gifts = standings.filter((h) => h.place > places);

  async function send() {
    setError(null);
    setSent(null);
    const r = await publishRangoli();
    if ("error" in r) { setError(r.error); return; }
    setSent(fill(t.rangoli.sentToQueue, { n: r.written, places: r.places }));
  }

  return (
    <AdminShell title={t.rangoli.title} back="/admin">
      <p className="text-[12.5px] text-muted">{fill(t.rangoli.houses, { n: houses })}</p>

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
            {ties.map((tie) => (
              <Card key={tie.place} tone="accent" className="mt-2">
                <p className="text-[13px] font-semibold text-maroon">
                  {fill(t.rangoli.tieNote, { n: tie.place })}
                </p>
              </Card>
            ))}

            <div className="mt-2 space-y-2">
              {winners.map((h) => (
                <HouseRow key={h.house_id} h={h} label={fill(t.rangoli.ofTeams, { n: h.teams_counted })} />
              ))}
            </div>

            {/* Send the top N to the approval queue. Nothing goes public
                here: it joins the same queue every other result does. */}
            <Card tone="warm" className="mt-3">
              <p className="text-[12.5px] leading-relaxed text-[#5C4A3E]">
                {fill(t.rangoli.publishWhat, { n: places })}
              </p>
              {queued > 0 ? (
                <p className="mt-1 text-[11.5px] text-muted">
                  {fill(t.rangoli.alreadyQueued, { n: queued })}
                </p>
              ) : null}
              <div className="mt-3">
                <PrimaryButton onClick={send}>{t.rangoli.publish}</PrimaryButton>
              </div>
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
