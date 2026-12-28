"use client";

import { useState } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { fill } from "@/i18n/fill";
import {
  AppShell,
  HomeHeader,
  HomeNav,
  HomeSection,
  PrimaryButton,
} from "@/components/ui";
import { IconHome, IconList, IconPerson } from "@/components/ui/icons";
import { HOME } from "@/lib/auth/roles";

export function AccountView({
  name,
  phone,
  role,
  team,
  myCompetitions,
  contact,
}: {
  name: string;
  phone: string;
  role: string;
  /** A judge's team name, or null for everybody else. */
  team: string | null;
  /** How many competitions an organiser holds, or null for everybody else. */
  myCompetitions: number | null;
  /** The committee's public number, so a stuck volunteer can ring someone. */
  contact: string | null;
}) {
  const { t } = useLang();

  // Back to their own work, whatever their role is — an account screen
  // with only a sign-out button is a dead end.
  const home = HOME[role as keyof typeof HOME] ?? "/";

  // The same words the home screens use, so a judge is "நடுவர்" on both
  // and never "நடுவர் குழு" on one of them.
  const roleLabel =
    role === "admin"
      ? t.hub.roleAdmin
      : role === "judge"
        ? t.hub.roleJudge
        : role === "organiser"
          ? t.hub.roleOrganiser
          : role;

  async function signOut() {
    await fetch("/api/auth/sign-out", { method: "POST" });
    window.location.assign("/login");
  }

  return (
    <AppShell>
      <HomeHeader
        crumb={t.hub.accountTitle}
        greeting={t.hub.greeting}
        name={name}
        role={`${roleLabel} · ${t.app.place.split(",")[0]}`}
        event={t.app.name}
        dates={t.app.dates}
      />

      <div className="grain flex-1 px-4 pb-6 pt-4">
        <section className="rounded-tile border border-line bg-card p-[14px] shadow-[0_1px_3px_#8E24200D]">
          <p className="text-[12px] font-semibold uppercase tracking-[1.2px] text-muted">
            {t.hub.accountWho}
          </p>
          <p className="mt-2 text-[19px] font-extrabold leading-[1.25]">{name}</p>
          <p className="mt-0.5 font-latin text-[14.5px] text-muted">+91 {phone}</p>

          <dl className="mt-3 flex flex-col gap-2 border-t border-line-soft pt-3">
            <Row label={t.admin.role} value={roleLabel} />
            {team ? <Row label={t.hub.myTeam} value={team} /> : null}
            {myCompetitions !== null ? (
              <Row label={t.hub.myComps} value={String(myCompetitions)} />
            ) : null}
          </dl>
        </section>

        <HomeSection>{t.hub.pinTitle}</HomeSection>
        <ChangePin />

        {contact ? (
          <>
            <HomeSection>{t.hub.helpTitle}</HomeSection>
            <section className="flex items-center gap-3 rounded-tile border border-[#E9C98F] bg-gradient-to-br from-[#FFF6E6] to-[#FDEBD2] p-[14px]">
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] leading-[1.5] text-[#6B5340]">{t.hub.helpBody}</p>
                <p className="mt-0.5 font-latin text-[15px] font-bold text-maroon">{contact}</p>
              </div>
              <a
                href={`tel:${contact}`}
                className="flex min-h-tap flex-none items-center gap-1.5 rounded-[10px] bg-maroon px-[15px] text-[13px] font-bold text-[#FFF3DF]"
              >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M6.6 3.5h3l1.5 3.7-1.9 1.4a12 12 0 0 0 5.2 5.2l1.4-1.9 3.7 1.5v3a1.8 1.8 0 0 1-2 1.8A16.4 16.4 0 0 1 4.8 5.5a1.8 1.8 0 0 1 1.8-2Z" />
                </svg>
                {t.hub.helpCall}
              </a>
            </section>
          </>
        ) : null}
      </div>

      <HomeNav
        current="/account"
        signOutLabel={t.nav.signOut}
        onSignOut={signOut}
        items={[
          { href: home, label: t.nav.home, icon: <IconHome size={20} /> },
          { href: "/results", label: t.nav.results, icon: <IconList size={20} /> },
          { href: "/account", label: t.hub.accountTitle, icon: <IconPerson size={20} /> },
        ]}
      />
    </AppShell>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="text-right text-[14.5px] font-bold">{value}</dd>
    </div>
  );
}

/**
 * Changing your own PIN.
 *
 * Folded away behind one button, because on most visits this is not what
 * anybody came for — and an account screen that opens with three empty
 * boxes looks like a form to fill in rather than a page to read.
 */
function ChangePin() {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ current: "", next: "", again: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const digits = (v: string) => v.replace(/\D/g, "").slice(0, 4);

  if (done) {
    return (
      <section className="rounded-tile border border-[#C6E0CE] bg-green-pale p-[14px]">
        <p className="text-[13.5px] font-semibold leading-relaxed text-[#2A5540]">{t.hub.pinDone}</p>
      </section>
    );
  }

  if (!open) {
    return (
      <section className="rounded-tile border border-line bg-card p-[14px] shadow-[0_1px_3px_#8E24200D]">
        <p className="text-[13px] leading-[1.55] text-muted">{t.hub.pinSub}</p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-3 flex min-h-tap w-full items-center justify-center rounded-btn border border-field-line bg-field text-[14.5px] font-bold text-maroon"
        >
          {t.hub.pinChange}
        </button>
      </section>
    );
  }

  async function save() {
    setError(null);
    if (form.next.length !== 4) return setError(t.hub.pinErrBad);
    if (form.next !== form.again) return setError(t.hub.pinErrMatch);

    setBusy(true);
    const res = await fetch("/api/auth/change-pin", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ currentPin: form.current, newPin: form.next }),
    });
    const data = (await res.json().catch(() => null)) as
      | { ok?: boolean; error?: string; minutes?: number }
      | null;
    setBusy(false);

    if (data?.ok) {
      setForm({ current: "", next: "", again: "" });
      setDone(true);
      return;
    }
    setError(
      data?.error === "wrong_current"
        ? t.hub.pinErrWrong
        : data?.error === "same"
          ? t.hub.pinErrSame
          : data?.error === "bad_new"
            ? t.hub.pinErrBad
            : data?.error === "locked"
              ? fill(t.hub.pinErrLocked, { n: data.minutes ?? 15 })
              : t.hub.pinErrServer,
    );
  }

  return (
    <section className="rounded-tile border border-line bg-card p-[14px] shadow-[0_1px_3px_#8E24200D]">
      <Pin
        label={t.hub.pinCurrent}
        value={form.current}
        onChange={(v) => setForm({ ...form, current: digits(v) })}
      />
      <Pin
        label={t.hub.pinNew}
        value={form.next}
        onChange={(v) => setForm({ ...form, next: digits(v) })}
      />
      <Pin
        label={t.hub.pinAgain}
        value={form.again}
        onChange={(v) => setForm({ ...form, again: digits(v) })}
      />

      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-field border border-[#E7C9BE] bg-[#FDF2EE] px-3 py-2.5 text-[13px] leading-relaxed text-maroon"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-3.5 flex gap-2">
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setError(null);
            setForm({ current: "", next: "", again: "" });
          }}
          className="min-h-tap flex-1 rounded-btn border border-field-line bg-white text-[14px] font-bold text-ink"
        >
          {t.admin.cancel}
        </button>
        <div className="flex-1">
          <PrimaryButton
            onClick={save}
            busy={busy}
            disabled={busy || form.current.length !== 4 || form.next.length !== 4}
          >
            {busy ? t.hub.pinSaving : t.hub.pinSave}
          </PrimaryButton>
        </div>
      </div>
    </section>
  );
}

function Pin({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="mt-2.5 block first:mt-0">
      <span className="block text-[13px] font-semibold text-muted">{label}</span>
      {/* A number pad, but typed as text: a number input drops leading
          zeros and grows spinner arrows nobody wants on a PIN. */}
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1.5 h-12 w-full rounded-field border border-field-line bg-field px-3.5 font-latin text-[18px] tracking-[6px] outline-none focus:border-maroon"
      />
    </label>
  );
}
