"use client";

import Link from "next/link";
import { useState } from "react";
import { AppShell, Card, Field, PrimaryButton, PublicBar, PublicNav } from "@/components/ui";
import { useLang } from "@/i18n/LanguageProvider";
import { PIN_LENGTH } from "@/lib/auth/phone";
import { requestAccess } from "./actions";

export default function RequestScreen() {
  const { t } = useLang();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [wants, setWants] = useState<"organiser" | "judge">("organiser");
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (sent) {
    return (
      <AppShell fixed>
        <PublicBar title={t.request.title} />
        <div className="grain flex min-h-0 flex-1 flex-col justify-center px-[18px]">
          <Card tone="good" className="text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-white">
              <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#2A6B45" strokeWidth="2.3" aria-hidden="true">
                <path d="M4 12.5l5 5L20 7" />
              </svg>
            </span>
            <p className="mt-3 text-[16px] font-extrabold text-ink">{t.request.doneTitle}</p>
            <p className="mt-2 text-[12.5px] leading-[1.7] text-[#4A3B32]">
              {t.request.doneBody}
            </p>
          </Card>
        </div>
        <PublicNav
          here="signin"
          invitation={t.pub.invitation}
          results={t.pub.results}
          signIn={t.pub.signIn}
        />
      </AppShell>
    );
  }

  return (
    <AppShell fixed>
      <PublicBar
        title={t.request.title}
        sub={t.request.sub}
        back="/login"
        backLabel={t.request.back}
      />

      <div className="grain min-h-0 flex-1 overflow-y-auto px-[18px] pb-5 pt-4">
        <div className="flex flex-col gap-3">
          <Field id="rq-name" label={t.request.name}>
            <input
              id="rq-name"
              value={name}
              onChange={(e) => { setName(e.target.value); setError(null); }}
              autoComplete="name"
              className="h-12 w-full rounded-field border border-field-line bg-field px-3 text-[14px] outline-none focus:border-maroon"
            />
          </Field>

          <Field id="rq-phone" label={t.request.phone} hint={t.request.phoneHint}>
            <input
              id="rq-phone"
              value={phone}
              onChange={(e) => { setPhone(e.target.value.replace(/\D/g, "").slice(0, 10)); setError(null); }}
              inputMode="numeric"
              maxLength={10}
              autoComplete="tel"
              className="h-12 w-full rounded-field border border-field-line bg-field px-3 text-[14px] tabular-nums outline-none focus:border-maroon"
            />
          </Field>

          {/* They choose it, and it is never written down anywhere -
              it goes straight to be hashed. That is the whole reason
              they are asked now instead of being read one out over a
              noisy ground later. (D86) */}
          <Field id="rq-pin" label={t.request.pin} hint={t.request.pinHint}>
            <input
              id="rq-pin"
              value={pin}
              onChange={(e) => { setPin(e.target.value.replace(/\D/g, "").slice(0, 6)); setError(null); }}
              inputMode="numeric"
              maxLength={6}
              autoComplete="new-password"
              placeholder={"\u2022".repeat(PIN_LENGTH)}
              className="h-12 w-full rounded-field border border-field-line bg-field px-3 text-[18px] tracking-[6px] tabular-nums outline-none focus:border-maroon"
            />
          </Field>

          <div>
            <p className="text-[12px] font-semibold text-muted">{t.request.wants}</p>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {(["organiser", "judge"] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setWants(w)}
                  className={`h-12 rounded-btn border text-[13px] font-bold ${
                    wants === w
                      ? "border-maroon bg-maroon text-[#FFF3DF]"
                      : "border-field-line bg-white text-ink"
                  }`}
                >
                  {w === "organiser" ? t.request.asOrganiser : t.request.asJudge}
                </button>
              ))}
            </div>
          </div>

          <Field id="rq-note" label={t.request.note} hint={t.request.noteHint}>
            <textarea
              id="rq-note"
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 200))}
              rows={3}
              className="w-full rounded-field border border-field-line bg-field px-3 py-2 text-[13.5px] outline-none focus:border-maroon"
            />
          </Field>
        </div>

        {error ? (
          <p className="mt-3 text-[12.5px] font-semibold text-maroon">{error}</p>
        ) : null}

        <div className="mt-4">
          <PrimaryButton
            onClick={async () => {
              setError(null);
              const r = await requestAccess({ name, phone, pin, wants, note });
              if ("error" in r) {
                setError(
                  r.error === "name" ? t.request.errName
                  : r.error === "phone" ? t.request.errPhone
                  : r.error === "pin" ? t.request.errPin
                  : r.error === "full" ? t.request.errFull
                  : t.request.errServer,
                );
                return;
              }
              setSent(true);
            }}
          >
            {t.request.send}
          </PrimaryButton>
        </div>

        {/* Said plainly so nobody waits by the phone. */}
        <Card tone="warm" className="mt-3">
          <p className="text-[11.5px] leading-[1.7] text-[#5C4A3E]">{t.request.whatNext}</p>
        </Card>
      </div>

      <PublicNav
        here="signin"
        invitation={t.pub.invitation}
        results={t.pub.results}
        signIn={t.pub.signIn}
      />
    </AppShell>
  );
}
