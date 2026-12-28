"use client";

import { useState, useTransition } from "react";
import {
  AppShell,
  Card,
  DashedButton,
  GhostButton,
  HeaderLink,
  PrimaryButton,
  StatusChip,
  WorkBody,
  WorkHeader,
} from "@/components/ui";
import { useLang } from "@/i18n/LanguageProvider";
import {
  addMember, addPlayer, addStandin, addTeam,
  removeMember, removePlayer, removeStandin, removeTeam,
} from "../actions";

export type TeamRow = {
  id: string;
  name: string;
  captain: string | null;
  street: string | null;
  members: { id: string; name: string }[];
};

export type PlayerRow = {
  registrationId: string;
  name: string;
  father: string | null;
  age: number | null;
  gender: string | null;
};

import { fill } from "@/i18n/fill";

export default function RegisterScreen({
  competitionId,
  nameTa,
  nameEn,
  needsRegistration,
  mine,
  backTo,
  teams,
  players,
  type,
  standins,
  candidates,
  canManageStandins,
}: {
  competitionId: string;
  nameTa: string;
  nameEn: string;
  type: string;
  needsRegistration: boolean;
  mine: boolean;
  backTo: string;
  teams: TeamRow[];
  players: PlayerRow[];
  standins: { id: string; name: string }[];
  candidates: { id: string; name: string }[];
  canManageStandins: boolean;
}) {
  const { t, lang } = useLang();
  const en = lang === "en";
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const title = en ? nameEn : nameTa;

  function run(fn: () => Promise<{ error?: string } | { ok: true } | { id: string }>) {
    start(async () => {
      setError(null);
      const r = await fn();
      if (r && "error" in r && r.error) setError(r.error);
    });
  }

  const standinSection = (
    <Standins
      competitionId={competitionId}
      standins={standins}
      candidates={candidates}
      canManage={canManageStandins}
      pending={pending}
      run={run}
    />
  );

  const head = (
    <WorkHeader
      back={backTo}
      backLabel={t.common.back}
      crumb={t.work.registering}
      title={title}
      sub={
        needsRegistration
          ? type === "team"
            ? fill(t.reg.teamCount, { n: teams.length })
            : fill(t.reg.playerCount, { n: players.length })
          : null
      }
      extra={
        /* The other half of this competition, one tap away. */
        <HeaderLink href={`/organiser/${competitionId}`}>
          {t.work.enterWinnersShort}
        </HeaderLink>
      }
    />
  );

  if (!needsRegistration) {
    return (
      <AppShell fixed>
        {head}
        <WorkBody>
          <Card tone="warm">
            <h2 className="text-[14.5px] font-bold">{t.reg.notNeeded}</h2>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#4A3B32]">
              {t.reg.notNeededSub}
            </p>
          </Card>
          {error ? (
            <p className="mt-2 text-[12.5px] font-semibold text-maroon" role="alert">
              {error}
            </p>
          ) : null}
          {standinSection}
        </WorkBody>
      </AppShell>
    );
  }

  return (
    <AppShell fixed>
      {head}
      <WorkBody>
        {!mine ? (
          <Card tone="warm" className="mb-3 flex items-center gap-2.5">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#8A5A10" strokeWidth="2" aria-hidden="true" className="flex-none">
              <circle cx="12" cy="12" r="8.5" />
              <path d="M12 8v5M12 16h.01" />
            </svg>
            <p className="text-[12px] leading-relaxed text-[#4A3B32]">{t.reg.readOnly}</p>
          </Card>
        ) : null}

        {error ? (
          <p className="mb-2 text-[12.5px] font-semibold text-maroon" role="alert">
            {error}
          </p>
        ) : null}

        {type === "team" ? (
          <TeamList
            competitionId={competitionId}
            teams={teams}
            mine={mine}
            pending={pending}
            run={run}
          />
        ) : (
          <PlayerList
            competitionId={competitionId}
            players={players}
            mine={mine}
            pending={pending}
            run={run}
          />
        )}

        {standinSection}
      </WorkBody>
    </AppShell>
  );
}

/* ------------------------------------------------------------------ */

function Standins({
  competitionId,
  standins,
  candidates,
  canManage,
  pending,
  run,
}: {
  competitionId: string;
  standins: { id: string; name: string }[];
  candidates: { id: string; name: string }[];
  canManage: boolean;
  pending: boolean;
  run: (fn: () => Promise<{ error?: string } | { ok: true } | { id: string }>) => void;
}) {
  const { t } = useLang();
  const [picked, setPicked] = useState("");

  return (
    <section className="mt-6">
      <h2 className="text-[13px] font-bold text-ink">{t.standin.title}</h2>
      <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{t.standin.sub}</p>

      <Card className="mt-2">
        {standins.length === 0 ? (
          <p className="text-[13px] text-muted">{t.standin.none}</p>
        ) : (
          standins.map((h) => (
            <div
              key={h.id}
              className="flex items-center justify-between border-b border-[#F3E9D8] py-2 last:border-b-0"
            >
              <span className="text-[13.5px] font-semibold">{h.name}</span>
              {canManage ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => run(() => removeStandin(h.id, competitionId))}
                  className="min-h-[36px] flex-none rounded-full border border-field-line px-3 text-[11.5px] font-bold text-muted disabled:opacity-40"
                >
                  {t.standin.remove}
                </button>
              ) : null}
            </div>
          ))
        )}
      </Card>

      {canManage ? (
        candidates.length === 0 ? (
          <p className="mt-2 text-[11.5px] text-muted">{t.standin.noneAvailable}</p>
        ) : (
          <div className="mt-2 flex flex-col gap-2">
            <select
              value={picked}
              onChange={(e) => setPicked(e.target.value)}
              aria-label={t.standin.choose}
              className="min-h-tap w-full rounded-field border border-field-line bg-field px-3 text-[14px] outline-none focus:border-maroon"
            >
              <option value="">{t.standin.choose}</option>
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <PrimaryButton
              disabled={pending || !picked}
              onClick={() =>
                run(async () => {
                  const r = await addStandin(competitionId, picked);
                  if (!("error" in r)) setPicked("");
                  return r;
                })
              }
            >
              {t.standin.add}
            </PrimaryButton>
          </div>
        )
      ) : (
        <p className="mt-2 text-[11.5px] text-muted">{t.standin.onlyOrganiser}</p>
      )}

      <p className="mt-1.5 text-[11px] text-muted">{t.standin.note}</p>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function TeamList({
  competitionId,
  teams,
  mine,
  pending,
  run,
}: {
  competitionId: string;
  teams: TeamRow[];
  mine: boolean;
  pending: boolean;
  run: (fn: () => Promise<{ error?: string } | { ok: true } | { id: string }>) => void;
}) {
  const { t } = useLang();
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: "", captain: "", street: "" });

  return (
    <>
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="text-[13px] font-bold text-ink">{t.reg.teams}</h2>
        <span className="text-[11px] text-muted">{fill(t.reg.teamCount, { n: teams.length })}</span>
      </div>

      {teams.length === 0 && !adding ? (
        <Card>
          <p className="text-[13px] text-muted">{t.reg.noneTeams}</p>
        </Card>
      ) : null}

      <div className="flex flex-col gap-2.5">
        {teams.map((team) => (
          <Team key={team.id} team={team} competitionId={competitionId} mine={mine} pending={pending} run={run} />
        ))}
      </div>

      {mine ? (
        adding ? (
          <Card className="mt-2.5">
            <Input label={t.reg.teamName} value={form.name} onChange={(v) => setForm({ ...form, name: v })} autoFocus />
            <div className="mt-2">
              <Input label={t.reg.captain} value={form.captain} onChange={(v) => setForm({ ...form, captain: v })} />
            </div>
            <div className="mt-2">
              <Input label={t.reg.street} value={form.street} onChange={(v) => setForm({ ...form, street: v })} />
            </div>
            <div className="mt-3 flex gap-2">
              <PrimaryButton
                disabled={pending || !form.name.trim()}
                onClick={() =>
                  run(async () => {
                    const r = await addTeam({ competitionId, ...form });
                    if (!("error" in r)) {
                      setForm({ name: "", captain: "", street: "" });
                      setAdding(false);
                    }
                    return r;
                  })
                }
              >
                {pending ? t.reg.saving : t.reg.save}
              </PrimaryButton>
              <GhostButton onClick={() => setAdding(false)}>{t.reg.cancel}</GhostButton>
            </div>
          </Card>
        ) : (
          <div className="mt-2.5">
            <DashedButton onClick={() => setAdding(true)}>+ {t.reg.addTeam}</DashedButton>
          </div>
        )
      ) : null}
    </>
  );
}

function Team({
  team,
  competitionId,
  mine,
  pending,
  run,
}: {
  team: TeamRow;
  competitionId: string;
  mine: boolean;
  pending: boolean;
  run: (fn: () => Promise<{ error?: string } | { ok: true } | { id: string }>) => void;
}) {
  const { t } = useLang();
  const [name, setName] = useState("");
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);

  return (
    <Card>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-[14.5px] font-bold">{team.name}</h3>
          <p className="mt-0.5 text-[11.5px] text-muted">
            {team.captain ? `${t.reg.captain}: ${team.captain}` : null}
            {team.captain && team.street ? " · " : null}
            {team.street}
          </p>
        </div>
        <StatusChip tone="quiet">{fill(t.reg.squadCount, { n: team.members.length })}</StatusChip>
      </div>

      {team.members.length > 0 ? (
        <ul className="mt-2">
          {team.members.map((m) => (
            <li
              key={m.id}
              className="flex items-center justify-between border-b border-[#F3E9D8] py-1.5 last:border-b-0"
            >
              <span className="text-[13px]">{m.name}</span>
              {mine ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => run(() => removeMember(m.id, competitionId))}
                  className="min-h-[36px] flex-none rounded-full border border-field-line px-3 text-[11.5px] font-bold text-muted disabled:opacity-40"
                >
                  {t.reg.remove}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {mine ? (
        <div className="mt-2.5">
          {open ? (
            <div className="flex gap-2">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.reg.memberName}
                aria-label={t.reg.memberName}
                autoFocus
                className="min-h-tap w-full rounded-field border border-field-line bg-field px-3 text-[14px] outline-none focus:border-maroon"
              />
              <PrimaryButton
                disabled={pending || !name.trim()}
                onClick={() =>
                  run(async () => {
                    const r = await addMember(team.id, name, competitionId);
                    if (!("error" in r)) setName("");
                    return r;
                  })
                }
              >
                {t.reg.save}
              </PrimaryButton>
            </div>
          ) : (
            <DashedButton onClick={() => setOpen(true)}>+ {t.reg.addMember}</DashedButton>
          )}

          {asking ? (
            <div className="mt-2.5 rounded-field border border-[#E9C98F] bg-[#FFF8EC] p-3">
              <p className="text-[12.5px] font-bold leading-snug">
                {fill(t.reg.confirmRemoveTeam, { name: team.name })}
              </p>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#6B5340]">
                {fill(t.reg.confirmRemoveTeamWhat, { n: team.members.length })}
              </p>
              <div className="mt-2.5 flex gap-2">
                <GhostButton onClick={() => setAsking(false)} className="flex-1 text-[12.5px]">
                  {t.admin.keepIt}
                </GhostButton>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => run(() => removeTeam(team.id, competitionId))}
                  className="min-h-tap flex-1 rounded-btn bg-maroon text-[12.5px] font-bold text-[#FFF3DF] disabled:opacity-50"
                >
                  {t.reg.confirmRemoveTeamDo}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={pending}
              onClick={() => setAsking(true)}
              className="mt-2.5 min-h-[38px] w-full rounded-btn border border-field-line text-[11.5px] font-bold text-muted disabled:opacity-40"
            >
              {t.reg.remove} — {team.name}
            </button>
          )}
        </div>
      ) : null}
    </Card>
  );
}

/* ------------------------------------------------------------------ */

function PlayerList({
  competitionId,
  players,
  mine,
  pending,
  run,
}: {
  competitionId: string;
  players: PlayerRow[];
  mine: boolean;
  pending: boolean;
  run: (fn: () => Promise<{ error?: string } | { ok: true } | { id: string }>) => void;
}) {
  const { t } = useLang();
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: "", father: "", age: "", gender: "" as "boy" | "girl" | "" });

  return (
    <>
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="text-[13px] font-bold text-ink">{t.reg.players}</h2>
        <span className="text-[11px] text-muted">
          {fill(t.reg.playerCount, { n: players.length })}
        </span>
      </div>

      {players.length === 0 && !adding ? (
        <Card>
          <p className="text-[13px] text-muted">{t.reg.none}</p>
        </Card>
      ) : (
        <Card>
          {players.map((p) => (
            <div
              key={p.registrationId}
              className="flex items-center gap-2.5 border-b border-[#F3E9D8] py-2 last:border-b-0"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-semibold">{p.name}</p>
                <p className="truncate text-[11px] text-muted">
                  {[p.father, p.age ? `${p.age}` : null].filter(Boolean).join(" · ")}
                </p>
              </div>
              {mine ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => run(() => removePlayer(p.registrationId, competitionId))}
                  className="min-h-[36px] flex-none rounded-full border border-field-line px-3 text-[11.5px] font-bold text-muted disabled:opacity-40"
                >
                  {t.reg.remove}
                </button>
              ) : null}
            </div>
          ))}
        </Card>
      )}

      {mine ? (
        adding ? (
          <Card className="mt-2.5">
            <Input label={t.reg.name} value={form.name} onChange={(v) => setForm({ ...form, name: v })} autoFocus />
            <div className="mt-2">
              <Input label={t.reg.father} value={form.father} onChange={(v) => setForm({ ...form, father: v })} />
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Input label={t.reg.age} value={form.age} onChange={(v) => setForm({ ...form, age: v })} numeric />
              <label className="block">
                <span className="block text-[11px] font-semibold text-muted">{t.reg.gender}</span>
                <div className="mt-1 flex gap-1.5">
                  {(["boy", "girl"] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setForm({ ...form, gender: form.gender === g ? "" : g })}
                      aria-pressed={form.gender === g}
                      className={`h-11 flex-1 rounded-field border text-[13px] font-semibold ${
                        form.gender === g
                          ? "border-maroon bg-maroon text-[#FFF8EC]"
                          : "border-field-line bg-field text-ink"
                      }`}
                    >
                      {g === "boy" ? t.reg.boy : t.reg.girl}
                    </button>
                  ))}
                </div>
              </label>
            </div>
            <div className="mt-3 flex gap-2">
              <PrimaryButton
                disabled={pending || !form.name.trim()}
                onClick={() =>
                  run(async () => {
                    const r = await addPlayer({ competitionId, ...form });
                    if (!("error" in r)) {
                      setForm({ name: "", father: "", age: "", gender: "" });
                      setAdding(false);
                    }
                    return r;
                  })
                }
              >
                {pending ? t.reg.saving : t.reg.save}
              </PrimaryButton>
              <GhostButton onClick={() => setAdding(false)}>{t.reg.cancel}</GhostButton>
            </div>
          </Card>
        ) : (
          <div className="mt-2.5">
            <DashedButton onClick={() => setAdding(true)}>+ {t.reg.addPlayer}</DashedButton>
          </div>
        )
      ) : null}
    </>
  );
}

function Input({
  label,
  value,
  onChange,
  autoFocus,
  numeric,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
  numeric?: boolean;
}) {
  return (
    <label className="block">
      <span className="block text-[11px] font-semibold text-muted">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoFocus={autoFocus}
        inputMode={numeric ? "numeric" : undefined}
        className="mt-1 h-11 w-full rounded-field border border-field-line bg-field px-3 text-[13.5px] outline-none focus:border-maroon"
      />
    </label>
  );
}
