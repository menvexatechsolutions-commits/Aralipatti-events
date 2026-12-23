"use client";

import { useState, useTransition } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { AdminShell } from "@/components/AdminShell";
import { Card, Field, DashedButton, GhostButton, PrimaryButton, StatusChip } from "@/components/ui";
import { RoleNav } from "@/components/RoleNav";
import { toRupees, type Donation } from "@/lib/money";
import { addDonation, removeDonation, setDonorsPublic } from "./actions";

const KINDS = ["cash", "upi", "kind"] as const;

export function DonorsScreen({
  donations,
  count,
  total,
  isPublic,
}: {
  donations: Donation[];
  count: number;
  total: number;
  isPublic: boolean;
}) {
  const { t } = useLang();
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [form, setForm] = useState({
    name: "", place: "", phone: "", amount: "", kind: "cash" as (typeof KINDS)[number], note: "",
  });

  const kindLabel = (k: string) =>
    k === "upi" ? t.donors.upi : k === "kind" ? t.donors.inKind : t.donors.cash;

  function save() {
    setError(null);
    start(async () => {
      const r = await addDonation(form);
      if ("error" in r) { setError(r.error); return; }
      setForm({ name: "", place: "", phone: "", amount: "", kind: "cash", note: "" });
      setAdding(false);
    });
  }

  return (
    <AdminShell title={t.donors.title}>
      {/* The number everybody asks for, at the top where it cannot be missed. */}
      <Card tone="warm" className="mb-3">
        <p className="text-[11.5px] font-semibold uppercase tracking-[1px] text-muted">
          {t.donors.received}
        </p>
        <p className="mt-1 text-[30px] font-bold leading-none text-maroon tabular-nums">
          ₹ {toRupees(total)}
        </p>
        <p className="mt-1.5 text-[12px] text-muted">
          {count} {count === 1 ? t.donors.donor : t.donors.donorsWord}
        </p>
      </Card>

      {/* Whether the village can see the list. Off until it is turned on. */}
      <Card className="mb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[13.5px] font-bold">{t.donors.showPublic}</p>
            <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">
              {isPublic ? t.donors.showPublicOn : t.donors.showPublicOff}
            </p>
          </div>
          <StatusChip tone={isPublic ? "done" : "quiet"}>
            {isPublic ? t.donors.on : t.donors.off}
          </StatusChip>
        </div>
        <div className="mt-3">
          <GhostButton
            onClick={() => start(async () => { await setDonorsPublic(!isPublic); })}
          >
            {isPublic ? t.donors.hideIt : t.donors.showIt}
          </GhostButton>
        </div>
        <p className="mt-2 text-[10.5px] leading-relaxed text-muted">{t.donors.phoneNever}</p>
      </Card>

      {error ? (
        <p role="alert" className="mb-3 rounded-field border border-[#E7C9BE] bg-[#FDF2EE] px-3 py-2.5 text-[12px] text-[#8E2420]">
          {error}
        </p>
      ) : null}

      {adding ? (
        <Card className="mb-3">
          <Field id="d-name" label={t.donors.name} value={form.name}
                 onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Field id="d-amount" label={t.donors.amount} inputMode="decimal" placeholder="500"
                   value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            <Field id="d-place" label={t.donors.place} value={form.place}
                   onChange={(e) => setForm({ ...form, place: e.target.value })} />
          </div>
          <div className="mt-3">
            <span className="mb-1.5 block text-[11.5px] font-semibold text-[#4A3B32]">{t.donors.kind}</span>
            <div className="flex gap-2">
              {KINDS.map((k) => (
                <button key={k} type="button" onClick={() => setForm({ ...form, kind: k })}
                  className={`min-h-tap flex-1 rounded-field border px-3 text-[13px] ${
                    form.kind === k
                      ? "border-maroon bg-tint font-bold text-maroon"
                      : "border-field-line bg-field text-muted"
                  }`}>
                  {kindLabel(k)}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Field id="d-phone" label={t.donors.phone} inputMode="numeric" value={form.phone}
                   onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <Field id="d-note" label={t.donors.note} value={form.note}
                   onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </div>
          <div className="mt-4 flex gap-2">
            <PrimaryButton onClick={save} busy={pending} disabled={pending}>
              {pending ? t.donors.saving : t.donors.save}
            </PrimaryButton>
            <GhostButton onClick={() => { setAdding(false); setError(null); }}>{t.donors.cancel}</GhostButton>
          </div>
        </Card>
      ) : (
        <div className="mb-3">
          <DashedButton onClick={() => setAdding(true)}>+ {t.donors.add}</DashedButton>
        </div>
      )}

      {donations.length === 0 ? (
        <Card><p className="text-[13px] text-muted">{t.donors.none}</p></Card>
      ) : (
        <div className="flex flex-col gap-2">
          {donations.map((d) => (
            <Card key={d.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-bold">{d.donor_name}</p>
                  <p className="mt-0.5 text-[11.5px] text-muted">
                    {[d.place, kindLabel(d.kind), d.received_on].filter(Boolean).join(" · ")}
                  </p>
                  {d.note ? <p className="mt-1 text-[11.5px] text-muted">{d.note}</p> : null}
                </div>
                <p className="shrink-0 text-[15px] font-bold tabular-nums text-maroon">
                  ₹ {toRupees(d.amount)}
                </p>
              </div>
              <div className="mt-2">
                <GhostButton onClick={() => start(async () => { await removeDonation(d.id); })}>
                  {t.donors.remove}
                </GhostButton>
              </div>
            </Card>
          ))}
        </div>
      )}

      <RoleNav home="/admin" />
    </AdminShell>
  );
}
