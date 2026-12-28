"use client";

import { useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { Card, GhostButton, PrimaryButton, StatusChip } from "@/components/ui";
import { useLang } from "@/i18n/LanguageProvider";
import { approveRequest, declineRequest } from "./actions";
import type { AccessRequest } from "./page";

function fill(s: string, vars: Record<string, string | number>) {
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}

export default function RequestsScreen({
  requests,
  teams,
}: {
  requests: AccessRequest[];
  teams: { id: string; name: string }[];
}) {
  const { t } = useLang();
  const waiting = requests.filter((r) => r.status === "pending");
  const decided = requests.filter((r) => r.status !== "pending");

  return (
    <AdminShell title={t.requests.title} back="/admin">
      <p className="text-[12.5px] leading-relaxed text-muted">{t.requests.sub}</p>

      {waiting.length === 0 ? (
        <Card className="mt-3">
          <p className="text-[13px] text-muted">{t.requests.none}</p>
        </Card>
      ) : (
        <div className="mt-3 flex flex-col gap-2">
          {waiting.map((r) => (
            <Row key={r.id} r={r} teams={teams} />
          ))}
        </div>
      )}

      {decided.length > 0 ? (
        <section className="mt-6">
          <h2 className="text-[13px] font-bold text-ink">{t.requests.decided}</h2>
          <div className="mt-2 flex flex-col gap-2">
            {decided.map((r) => (
              <Card key={r.id}>
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-semibold text-ink">{r.full_name}</p>
                    <p className="text-[11.5px] tabular-nums text-muted">{r.phone}</p>
                  </div>
                  <StatusChip tone={r.status === "approved" ? "done" : "quiet"}>
                    {r.status === "approved" ? t.requests.approved : t.requests.declined}
                  </StatusChip>
                </div>
              </Card>
            ))}
          </div>
        </section>
      ) : null}
    </AdminShell>
  );
}

function Row({ r, teams }: { r: AccessRequest; teams: { id: string; name: string }[] }) {
  const { t } = useLang();
  const [team, setTeam] = useState(teams[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pin, setPin] = useState<string | null>(null);
  const [gone, setGone] = useState(false);

  if (gone) return null;

  // The PIN is shown once, here, and never stored anywhere that can be
  // read back. The admin reads it out; if it is lost, they reset it from
  // the people screen.
  if (pin) {
    return (
      <Card tone="accent">
        <p className="text-[13.5px] font-bold text-ink">{fill(t.requests.madeFor, { name: r.full_name })}</p>
        <p className="mt-1.5 text-[12px] leading-relaxed text-[#5C4A3E]">{t.requests.tellThem}</p>
        <p className="mt-2 text-center text-[30px] font-bold tabular-nums tracking-[6px] text-maroon">
          {pin}
        </p>
        <p className="mt-1 text-center text-[11px] text-muted">{t.requests.pinOnce}</p>
      </Card>
    );
  }

  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[14px] font-bold text-ink">{r.full_name}</p>
          <p className="text-[12px] tabular-nums text-muted">{r.phone}</p>
        </div>
        <StatusChip tone="waiting">
          {r.wants === "judge" ? t.requests.asJudge : t.requests.asOrganiser}
        </StatusChip>
      </div>

      {r.note ? (
        <p className="mt-2 rounded-field bg-[#FFFCF5] px-2.5 py-2 text-[12px] leading-relaxed text-[#5C4A3E]">
          {r.note}
        </p>
      ) : null}

      {/* A judge needs a team. Asked here rather than afterwards, because
          a judge without one cannot mark anything. */}
      {r.wants === "judge" ? (
        <div className="mt-2.5">
          <label className="block text-[11.5px] font-semibold text-muted" htmlFor={`team-${r.id}`}>
            {t.requests.team}
          </label>
          <select
            id={`team-${r.id}`}
            value={team}
            onChange={(e) => setTeam(e.target.value)}
            className="mt-1 h-11 w-full rounded-field border border-field-line bg-field px-2.5 text-[13.5px] outline-none focus:border-maroon"
          >
            {teams.length === 0 ? <option value="">{t.requests.noTeams}</option> : null}
            {teams.map((tm) => (
              <option key={tm.id} value={tm.id}>{tm.name}</option>
            ))}
          </select>
        </div>
      ) : null}

      {error ? <p className="mt-2 text-[12px] font-semibold text-maroon">{error}</p> : null}

      <div className="mt-2.5 flex gap-2">
        <div className="flex-1">
          <PrimaryButton
            onClick={async () => {
              setError(null);
              const res = await approveRequest(r.id, r.wants === "judge" ? team || null : null);
              if ("error" in res) { setError(res.error); return; }
              setPin(res.pin);
            }}
          >
            {t.requests.approve}
          </PrimaryButton>
        </div>
        <GhostButton
          onClick={async () => {
            setError(null);
            const res = await declineRequest(r.id);
            if ("error" in res) { setError(res.error); return; }
            setGone(true);
          }}
        >
          {t.requests.decline}
        </GhostButton>
      </div>
    </Card>
  );
}
