"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { AdminShell } from "@/components/AdminShell";
import { Card, DashedButton, Field, GhostButton, PrimaryButton, StatusChip } from "@/components/ui";
import { useLang } from "@/i18n/LanguageProvider";
import { linesFromCompetitions, saveEvent, saveInvitation, type InviteKey, type Line } from "./actions";

const BLANK: Line = { whenTa: "", whenEn: "", whatTa: "", whatEn: "" };

export default function ShareScreen({
  event,
  url,
  qr,
  values,
  lines: initialLines,
}: {
  url: string;
  qr: string;
  values: Record<InviteKey, string>;
  lines: Line[];
  /** The event's own name and dates — what the poster says. (D70) */
  event: { name: string; start_date: string; end_date: string } | null;
}) {
  const { t } = useLang();
  const [form, setForm] = useState(values);
  const [lines, setLines] = useState<Line[]>(initialLines);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function set(key: InviteKey, v: string) {
    setForm((f) => ({ ...f, [key]: v }));
    setSaved(false);
  }

  function setLine(i: number, patch: Partial<Line>) {
    setLines((ls) => ls.map((l, n) => (n === i ? { ...l, ...patch } : l)));
    setSaved(false);
  }

  function move(i: number, by: number) {
    setLines((ls) => {
      const next = [...ls];
      const j = i + by;
      if (j < 0 || j >= next.length) return ls;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
    setSaved(false);
  }

  const [ev, setEv] = useState({
    name: event?.name ?? "",
    start_date: event?.start_date ?? "",
    end_date: event?.end_date ?? "",
  });
  const [evSaved, setEvSaved] = useState(false);

  const qrHref = `data:image/svg+xml;utf8,${encodeURIComponent(qr)}`;

  return (
    <AdminShell title={t.share.title} back="/admin">
      <p className="text-[12.5px] leading-relaxed text-muted">{t.share.sub}</p>

      <Card className="mt-3">
        <p className="text-[11.5px] font-semibold text-muted">{t.share.link}</p>
        <p className="mt-1 break-all text-[13.5px] font-semibold text-ink">{url}</p>
        <div className="mt-2.5 flex gap-2">
          <GhostButton
            onClick={() => {
              navigator.clipboard.writeText(url);
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
          >
            {copied ? t.share.copied : t.share.copy}
          </GhostButton>
          <Link
            href="/"
            className="inline-flex h-11 items-center rounded-btn border border-field-line px-4 text-[13px] font-semibold text-ink"
          >
            {t.invitedit.preview}
          </Link>
        </div>
      </Card>

      <Card className="mt-3 text-center">
        <p className="text-[11.5px] font-semibold text-muted">{t.share.qr}</p>
        <div
          className="mx-auto mt-2 w-[180px] [&>svg]:h-auto [&>svg]:w-full"
          dangerouslySetInnerHTML={{ __html: qr }}
        />
        <p className="mt-1.5 text-[11px] text-muted">{t.share.qrSub}</p>
        <div className="mt-2.5">
          <a
            href={qrHref}
            download="aralipatti-pongal-qr.svg"
            className="inline-flex h-11 items-center rounded-btn border border-field-line px-4 text-[13px] font-semibold text-ink"
          >
            {t.share.download}
          </a>
        </div>
      </Card>

      {/* The lines. This is the invitation's body, and it is the admin's
          to write — the competition list is a starting point, not the
          thing itself. */}
      {/* The name and dates on the poster. These used to be fixed text
          inside the app, so changing the event changed nothing anybody
          could see. (D70) */}
      <Card className="mt-3">
        <p className="text-[13px] font-bold text-ink">{t.invitedit.eventTitle}</p>
        <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{t.invitedit.eventSub}</p>

        <div className="mt-3">
          <Field
            id="ev-name"
            label={t.invitedit.eventName}
            value={ev.name}
            onChange={(e) => { setEv({ ...ev, name: e.target.value }); setEvSaved(false); }}
          />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Field
            id="ev-from" type="date" label={t.invitedit.from} value={ev.start_date}
            onChange={(e) => { setEv({ ...ev, start_date: e.target.value }); setEvSaved(false); }}
          />
          <Field
            id="ev-to" type="date" label={t.invitedit.to} value={ev.end_date}
            onChange={(e) => { setEv({ ...ev, end_date: e.target.value }); setEvSaved(false); }}
          />
        </div>

        <div className="mt-3">
          <GhostButton
            busy={pending}
            onClick={() =>
              start(async () => {
                setError(null);
                const r = await saveEvent(ev);
                if ("error" in r) { setError(r.error); return; }
                setEvSaved(true);
              })
            }
          >
            {evSaved ? t.invitedit.savedShort : t.invitedit.saveEvent}
          </GhostButton>
        </div>
      </Card>

      <section className="mt-5">
        <h2 className="text-[13px] font-bold text-ink">{t.invitedit.lines}</h2>
        <p className="mt-0.5 text-[11.5px] text-muted">{t.invitedit.linesSub}</p>

        {lines.length === 0 ? (
          <Card tone="warm" className="mt-2">
            <p className="text-[12.5px] leading-relaxed text-[#4A3B32]">{t.invitedit.empty}</p>
            <p className="mt-1.5 text-[11.5px] text-muted">{t.invitedit.emptyLive}</p>
          </Card>
        ) : (
          <div className="mt-2 flex flex-col gap-2">
            {lines.map((l, i) => (
              <Card key={i}>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-muted">{i + 1}</span>
                  <div className="flex gap-1">
                    <TinyButton onClick={() => move(i, -1)} disabled={i === 0}>
                      {t.invitedit.up}
                    </TinyButton>
                    <TinyButton onClick={() => move(i, 1)} disabled={i === lines.length - 1}>
                      {t.invitedit.down}
                    </TinyButton>
                    <TinyButton
                      onClick={() => {
                        setLines((ls) => ls.filter((_, n) => n !== i));
                        setSaved(false);
                      }}
                    >
                      {t.invitedit.remove}
                    </TinyButton>
                  </div>
                </div>

                <div className="mt-2 grid grid-cols-2 gap-2">
                  <LineInput
                    label={`${t.invitedit.when} · த`}
                    value={l.whenTa}
                    onChange={(v) => setLine(i, { whenTa: v })}
                  />
                  <LineInput
                    label={`${t.invitedit.when} · EN`}
                    value={l.whenEn}
                    onChange={(v) => setLine(i, { whenEn: v })}
                  />
                  <LineInput
                    label={`${t.invitedit.what} · த`}
                    value={l.whatTa}
                    onChange={(v) => setLine(i, { whatTa: v })}
                  />
                  <LineInput
                    label={`${t.invitedit.what} · EN`}
                    value={l.whatEn}
                    onChange={(v) => setLine(i, { whatEn: v })}
                  />
                </div>
              </Card>
            ))}
          </div>
        )}

        <div className="mt-2 flex flex-col gap-2">
          <DashedButton
            onClick={() => {
              setLines((ls) => [...ls, { ...BLANK }]);
              setSaved(false);
            }}
          >
            + {t.invitedit.addLine}
          </DashedButton>

          <GhostButton
            busy={pending}
            disabled={pending}
            onClick={() =>
              start(async () => {
                const filled = await linesFromCompetitions();
                setLines(filled);
                setSaved(false);
              })
            }
          >
            {t.invitedit.fill}
          </GhostButton>
          <p className="text-[11px] text-muted">{t.invitedit.fillNote}</p>
        </div>
      </section>

      <section className="mt-5">
        <h2 className="text-[13px] font-bold text-ink">{t.share.words}</h2>
        <p className="mt-0.5 text-[11.5px] text-muted">{t.share.wordsSub}</p>

        <div className="mt-2 flex flex-col gap-3">
          <Text id="invite_eyebrow_ta" label={t.invitedit.eyebrowTa} form={form} set={set} rows={1} />
          <Text id="invite_eyebrow_en" label={t.invitedit.eyebrowEn} form={form} set={set} rows={1} />
          <Text id="invite_welcome_ta" label={t.share.welcomeTa} form={form} set={set} rows={3} />
          <Text id="invite_welcome_en" label={t.share.welcomeEn} form={form} set={set} rows={3} />
          <Text id="invite_heading_ta" label={t.invitedit.headingTa} form={form} set={set} rows={1} />
          <Text id="invite_heading_en" label={t.invitedit.headingEn} form={form} set={set} rows={1} />
          <Text id="invite_gift_ta" label={t.share.giftTa} form={form} set={set} rows={2} />
          <Text id="invite_gift_en" label={t.share.giftEn} form={form} set={set} rows={2} />
          <Text id="invite_closing_ta" label={t.invitedit.closingTa} form={form} set={set} rows={2} />
          <Text id="invite_closing_en" label={t.invitedit.closingEn} form={form} set={set} rows={2} />

          <Field id="invite_organiser" label={t.share.organiser}>
            <input
              id="invite_organiser"
              value={form.invite_organiser}
              onChange={(e) => set("invite_organiser", e.target.value)}
              className="h-11 w-full rounded-field border border-field-line bg-field px-3 text-[13.5px] outline-none focus:border-maroon"
            />
          </Field>

          <Field id="invite_contact" label={t.share.contact} hint={t.share.contactNote}>
            <input
              id="invite_contact"
              value={form.invite_contact}
              onChange={(e) => set("invite_contact", e.target.value)}
              inputMode="numeric"
              maxLength={10}
              className="h-11 w-full rounded-field border border-field-line bg-field px-3 text-[13.5px] tabular-nums outline-none focus:border-maroon"
            />
          </Field>
        </div>

        {error ? <p className="mt-2 text-[12.5px] font-semibold text-maroon">{error}</p> : null}

        <div className="mt-3 flex items-center gap-3">
          <PrimaryButton
            busy={pending}
            disabled={pending}
            onClick={() =>
              start(async () => {
                setError(null);
                const r = await saveInvitation(form, lines);
                if ("error" in r) setError(r.error);
                else setSaved(true);
              })
            }
          >
            {t.share.save}
          </PrimaryButton>
          {saved ? <StatusChip tone="done">{t.share.saved}</StatusChip> : null}
        </div>
      </section>
    </AdminShell>
  );
}

function Text({
  id,
  label,
  form,
  set,
  rows,
}: {
  id: InviteKey;
  label: string;
  form: Record<InviteKey, string>;
  set: (k: InviteKey, v: string) => void;
  rows: number;
}) {
  return (
    <Field id={id} label={label}>
      <textarea
        id={id}
        value={form[id]}
        onChange={(e) => set(id, e.target.value)}
        rows={rows}
        className="w-full rounded-field border border-field-line bg-field px-3 py-2 text-[13.5px] outline-none focus:border-maroon"
      />
    </Field>
  );
}

function LineInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="block text-[10.5px] font-semibold text-muted">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-0.5 h-10 w-full rounded-field border border-field-line bg-field px-2.5 text-[13px] outline-none focus:border-maroon"
      />
    </label>
  );
}

function TinyButton({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="rounded-full border border-field-line px-2.5 py-1 text-[11px] font-semibold text-ink disabled:opacity-35"
    >
      {children}
    </button>
  );
}
