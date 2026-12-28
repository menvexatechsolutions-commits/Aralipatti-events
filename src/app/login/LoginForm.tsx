"use client";

import Link from "next/link";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { Field, PrimaryButton } from "@/components/ui";
import { PIN_LENGTH } from "@/lib/auth/phone";
import { HOME, type Role } from "@/lib/auth/roles";

export function LoginForm() {
  const { t } = useLang();
  const router = useRouter();

  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/sign-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, pin }),
      });
      const data = await response.json().catch(() => ({}));

      if (response.ok && data.ok) {
        setPin("");
        // Full navigation, not router.push: the session cookie was set on
        // this response, and the server has to read it on the next request.
        const home = HOME[data.role as Role] ?? "/account";
        const next = new URLSearchParams(window.location.search).get("next");
        // Only follow `next` within the site, and only into this role's own
        // area. An open redirect in a sign-in page is a gift to anyone
        // sending villagers a link.
        const safe = next && next.startsWith(home) ? next : home;
        window.location.assign(safe);
        return;
      }

      if (data.error === "locked") {
        setError(t.auth.errLocked.replace("{minutes}", String(data.minutes ?? 15)));
      } else if (data.error === "disabled") {
        setError(t.auth.errDisabled);
      } else if (data.error === "awaiting_approval") {
        setError(t.auth.errWaiting);
      } else if (data.error === "request_declined") {
        setError(t.auth.errDeclined);
      } else if (data.error === "no_profile") {
        setError(t.auth.errNoRole);
      } else if (data.error === "invalid_credentials") {
        setError(t.auth.errInvalid);
      } else {
        setError(t.auth.errServer);
      }
      setPin("");
    } catch {
      setError(t.auth.errServer);
    } finally {
      setBusy(false);
    }
  }

  // Keeps the keypad honest: letters cannot reach either box.
  const digitsOnly = (value: string, max: number) => value.replace(/\D/g, "").slice(0, max);

  return (
    <form onSubmit={onSubmit} noValidate>
      <div>
        <label htmlFor="phone" className="mb-1.5 block text-[11.5px] font-semibold text-[#4A3B32]">
          {t.auth.phone}
        </label>
        <div className="flex items-center overflow-hidden rounded-field border border-field-line bg-field focus-within:border-maroon">
          <span className="border-r border-[#EEDFC8] px-3 text-[14px] leading-[46px] text-muted">+91</span>
          <input
            id="phone"
            name="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="username"
            placeholder="98765 43210"
            value={phone}
            onChange={(e) => setPhone(digitsOnly(e.target.value, 10))}
            className="min-w-0 flex-1 bg-transparent px-3 py-3 text-[15px] tracking-[0.5px] text-ink placeholder:text-[#A5937F] focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-4">
        <Field
          id="pin"
          label={t.auth.pin}
          hint={t.auth.pinHint}
          type="password"
          inputMode="numeric"
          autoComplete="current-password"
          placeholder={"\u2022".repeat(PIN_LENGTH)}
          value={pin}
          // Capped at six, not four: the PINs issued before the change to
          // four digits are six long and must still be typeable.
          onChange={(e) => setPin(digitsOnly(e.target.value, 6))}
          className="text-[18px] tracking-[6px]"
        />
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-3.5 rounded-field border border-[#E7C9BE] bg-[#FDF2EE] px-3 py-2.5 text-[12px] leading-relaxed text-[#8E2420]"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-[18px]">
        <PrimaryButton type="submit" busy={busy} disabled={busy || phone.length !== 10 || pin.length < PIN_LENGTH}>
          {busy ? t.auth.working : t.auth.go}
        </PrimaryButton>
      </div>

      <p className="mt-3.5 text-center text-[11px] leading-[1.65] text-muted">{t.auth.help}</p>

      {/* The way in for somebody who has no account yet. Below the sign-in
          button, because almost everybody arriving here already has one,
          and a villager who wandered in from the invitation should not be
          led into asking for something they do not need. (D79) */}
      <Link
        href="/request"
        className="mt-3 flex h-11 items-center justify-center rounded-btn border border-field-line bg-white text-[12.5px] font-bold text-maroon"
      >
        {t.auth.noAccount}
      </Link>
    </form>
  );
}
