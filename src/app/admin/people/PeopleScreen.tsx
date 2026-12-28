"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { fill } from "@/i18n/fill";
import { AdminShell } from "@/components/AdminShell";
import { Card, DashedButton, Field, GhostButton, PrimaryButton, StatusChip } from "@/components/ui";
import type { PersonRow } from "@/lib/db/competitions";

type Team = { id: string; name: string };

export function PeopleScreen({
  people,
  teams,
  meId,
}: {
  people: PersonRow[];
  teams: Team[];
  meId: string;
}) {
  const { t } = useLang();
  const router = useRouter();

  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<"organiser" | "judge" | "admin">("organiser");
  const [teamId, setTeamId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newPin, setNewPin] = useState<{ name: string; phone: string; pin: string } | null>(null);
  /** Which person is being asked about, and about what. */
  const [asking, setAsking] = useState<{ id: string; what: "pin" | "active" } | null>(null);

  const teamName = (id: string | null) => teams.find((x) => x.id === id)?.name ?? "";

  async function addPerson() {
    setBusy(true);
    setError(null);
    const response = await fetch("/api/admin/people", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, phone, role, judge_team_id: role === "judge" ? teamId : null }),
    });
    const data = await response.json().catch(() => ({}));
    setBusy(false);

    if (!response.ok || !data.ok) {
      setError(data.error === "phone_taken" ? t.admin.errPhoneTaken : t.admin.errSave);
      return;
    }

    // Shown once, and only here. The database keeps a hash, so this is the
    // only moment the PIN exists in readable form.
    setNewPin({ name, phone, pin: data.pin });
    setAdding(false);
    setName(""); setPhone(""); setTeamId("");
    router.refresh();
  }

  async function toggleActive(person: PersonRow) {
    await fetch("/api/admin/people", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: person.id, is_active: !person.is_active }),
    });
    router.refresh();
  }

  /**
   * Nothing here happens on one tap any more.
   *
   * Both of these buttons sat side by side, both fired straight away,
   * and both lock a volunteer out of their own account: one changes the
   * PIN under them, the other turns the account off. A thumb landing on
   * the wrong one is not discovered until 7am on the day, by the person
   * who can no longer sign in. So each asks first, by name. (D91)
   */
  async function resetPin(person: PersonRow) {
    const response = await fetch("/api/admin/people", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: person.id }),
    });
    const data = await response.json().catch(() => ({}));
    if (data.ok) setNewPin({ name: person.full_name, phone: person.phone, pin: data.pin });
    setAsking(null);
  }

  const roles: { key: typeof role; label: string }[] = [
    { key: "organiser", label: t.auth.organiser },
    { key: "judge", label: t.auth.judge },
    { key: "admin", label: t.auth.admin },
  ];

  return (
    <AdminShell
      title={t.admin.people}
      back="/admin"
      sub={fill(t.people.count, { n: people.length })}
    >
      {newPin ? (
        <Card tone="accent" className="mb-3">
          <p className="text-[13px] font-bold">{newPin.name} · +91 {newPin.phone}</p>
          <p className="my-2 text-center text-[30px] font-bold tracking-[8px] text-maroon">{newPin.pin}</p>
          <p className="text-[11.5px] leading-relaxed text-[#5C4A3E]">{t.admin.pinOnce}</p>
          <div className="mt-3">
            <GhostButton onClick={() => setNewPin(null)} className="w-full">{t.common.done}</GhostButton>
          </div>
        </Card>
      ) : null}

      {adding ? (
        <Card className="mb-3">
          <Field id="pname" label={t.admin.fullName} value={name} onChange={(e) => setName(e.target.value)} />
          <div className="mt-3">
            <Field
              id="pphone"
              label={t.admin.phone}
              inputMode="numeric"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
            />
          </div>

          <p className="mb-2 mt-4 text-[11.5px] font-semibold text-[#4A3B32]">{t.admin.role}</p>
          <div className="flex flex-wrap gap-2">
            {roles.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => setRole(r.key)}
                className={`min-h-tap rounded-full border px-3.5 py-2 text-[12.5px] font-semibold ${
                  role === r.key ? "border-maroon bg-maroon text-cream" : "border-line bg-field text-[#5C4A3E]"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          {role === "judge" ? (
            <div className="mt-3">
              <label htmlFor="team" className="mb-1.5 block text-[11.5px] font-semibold text-[#4A3B32]">
                {t.admin.judgeTeam}
              </label>
              <select
                id="team"
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
                className="min-h-tap w-full rounded-field border border-field-line bg-field px-3 py-2.5 text-[14.5px]"
              >
                <option value="">—</option>
                {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
              </select>
            </div>
          ) : null}

          <p className="mt-3 text-[11px] text-muted">{t.admin.pinGenerated}</p>

          {error ? (
            <p role="alert" className="mt-3 rounded-field border border-[#E7C9BE] bg-[#FDF2EE] px-3 py-2.5 text-[12px] text-[#8E2420]">
              {error}
            </p>
          ) : null}

          <div className="mt-3 flex gap-2">
            <GhostButton onClick={() => { setAdding(false); setError(null); }} className="flex-1">
              {t.admin.cancel}
            </GhostButton>
            <div className="flex-1">
              <PrimaryButton
                onClick={addPerson}
                busy={busy}
                disabled={busy || !name.trim() || phone.length !== 10 || (role === "judge" && !teamId)}
              >
                {busy ? t.admin.saving : t.admin.save}
              </PrimaryButton>
            </div>
          </div>
        </Card>
      ) : (
        <div className="mb-3">
          <DashedButton onClick={() => setAdding(true)}>+ {t.admin.addPerson}</DashedButton>
        </div>
      )}

      <div className="flex flex-col gap-2">
        {people.map((person) => (
          <Card key={person.id}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-[14.5px] font-bold">
                  {person.full_name}
                  {person.id === meId ? <span className="text-[11px] font-normal text-muted"> · {t.admin.you}</span> : null}
                </p>
                <p className="mt-0.5 text-[11.5px] text-muted">
                  +91 {person.phone}
                  {person.role === "judge" && person.judge_team_id ? ` · ${teamName(person.judge_team_id)}` : ""}
                </p>
              </div>
              <StatusChip tone={person.is_active ? "done" : "quiet"}>
                {person.role === "admin" ? t.auth.admin : person.role === "judge" ? t.auth.judge : t.auth.organiser}
              </StatusChip>
            </div>

            {person.id === meId ? null : asking?.id === person.id ? (
              <div className="mt-3 rounded-field border border-[#E9C98F] bg-[#FFF8EC] p-3">
                <p className="text-[13px] font-bold leading-snug">
                  {fill(
                    asking.what === "pin"
                      ? t.admin.confirmReset
                      : person.is_active
                        ? t.admin.confirmOff
                        : t.admin.confirmOn,
                    { name: person.full_name },
                  )}
                </p>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#6B5340]">
                  {asking.what === "pin"
                    ? t.admin.confirmResetWhat
                    : person.is_active
                      ? t.admin.confirmOffWhat
                      : t.admin.confirmOnWhat}
                </p>
                <div className="mt-3 flex gap-2">
                  <GhostButton onClick={() => setAsking(null)} className="flex-1 text-[12.5px]">
                    {t.admin.keepIt}
                  </GhostButton>
                  <button
                    type="button"
                    onClick={() =>
                      asking.what === "pin" ? resetPin(person) : toggleActive(person)
                    }
                    className="min-h-tap flex-1 rounded-btn bg-maroon text-[12.5px] font-bold text-[#FFF3DF]"
                  >
                    {asking.what === "pin"
                      ? t.admin.confirmResetDo
                      : person.is_active
                        ? t.admin.confirmOffDo
                        : t.admin.confirmOnDo}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3 flex gap-2">
                <GhostButton
                  onClick={() => setAsking({ id: person.id, what: "pin" })}
                  className="flex-1 text-[12px]"
                >
                  {t.admin.resetPin}
                </GhostButton>
                <GhostButton
                  onClick={() => setAsking({ id: person.id, what: "active" })}
                  className="flex-1 text-[12px]"
                >
                  {person.is_active ? t.admin.turnOff : t.admin.turnOn}
                </GhostButton>
              </div>
            )}
          </Card>
        ))}
      </div>
    </AdminShell>
  );
}
