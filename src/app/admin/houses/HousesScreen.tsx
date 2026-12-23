"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { AdminShell } from "@/components/AdminShell";
import { Card, DashedButton, Field, GhostButton, PrimaryButton } from "@/components/ui";
import { addHouse, removeHouse, updateHouse } from "./actions";

type House = { id: string; house_no: string | null; owner_name: string; street: string | null; owner_phone: string | null; status: string };

export function HousesScreen({ houses }: { houses: House[] }) {
  const { t, lang } = useLang();
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState({ house_no: "", owner_name: "", street: "", owner_phone: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const needle = query.trim().toLowerCase();
  const shown = needle
    ? houses.filter(
        (h) =>
          (h.house_no ?? "").toLowerCase().includes(needle) ||
          h.owner_name.toLowerCase().includes(needle) ||
          (h.street ?? "").toLowerCase().includes(needle) ||
          (h.owner_phone ?? "").includes(needle),
      )
    : houses;

  function startAdd() {
    setForm({ house_no: "", owner_name: "", street: houses.at(-1)?.street ?? "", owner_phone: "" });
    setEditing(null);
    setAdding(true);
    setError(null);
  }

  function startEdit(house: House) {
    setForm({ house_no: house.house_no ?? "", owner_name: house.owner_name, street: house.street ?? "", owner_phone: house.owner_phone ?? "" });
    setAdding(false);
    setEditing(house.id);
    setError(null);
  }

  async function save() {
    setBusy(true);
    setError(null);
    const result = editing
      ? await updateHouse({ id: editing, ...form })
      : await addHouse(form);
    setBusy(false);

    if ("error" in result && result.error) { setError(result.error); return; }

    // Adding stays open with the street kept, because this is typed in one
    // sitting, street by street, and reopening the form each time is the
    // difference between an hour and an afternoon.
    if (editing) { setEditing(null); }
    else { setForm({ house_no: "", owner_name: "", street: form.street, owner_phone: "" }); }
    router.refresh();
  }

  async function remove(id: string) {
    const result = await removeHouse(id);
    if ("error" in result && result.error) { setError(result.error); return; }
    router.refresh();
  }

  const open = adding || editing !== null;

  return (
    <AdminShell title={t.admin.houses} back="/admin">
      <p className="mb-3 text-[12px] text-muted">
        {houses.length} {lang === "ta" ? "வீடுகள்" : houses.length === 1 ? "house" : "houses"}
      </p>

      {open ? (
        <Card className="mb-3">
          <Field
            id="hno"
            label={lang === "ta" ? "வீட்டு எண் (இருந்தால்)" : "House number (if it has one)"}
            value={form.house_no}
            onChange={(e) => setForm({ ...form, house_no: e.target.value })}
          />
          <div className="mt-3">
            <Field
              id="hown"
              label={lang === "ta" ? "வீட்டு உரிமையாளர்" : "Owner's name"}
              value={form.owner_name}
              onChange={(e) => setForm({ ...form, owner_name: e.target.value })}
            />
          </div>
          <div className="mt-3">
            <Field
              id="hphone"
              label={lang === "ta" ? "கைபேசி எண் (இருந்தால்)" : "Mobile number (if they give one)"}
              inputMode="numeric"
              value={form.owner_phone}
              onChange={(e) => setForm({ ...form, owner_phone: e.target.value.replace(/\D/g, "").slice(0, 10) })}
            />
            <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">
              {lang === "ta"
                ? "இது பொதுப் பக்கத்தில் காட்டப்படாது. ஒரே வீட்டை இரு குழுக்கள் இரு முறை சேர்ப்பதைத் தடுக்கவே."
                : "Never shown publicly. It is only here so two teams cannot add the same house twice."}
            </p>
          </div>

          <div className="mt-3">
            <Field
              id="hstreet"
              label={lang === "ta" ? "தெரு" : "Street"}
              value={form.street}
              onChange={(e) => setForm({ ...form, street: e.target.value })}
            />
          </div>

          {error ? (
            <p role="alert" className="mt-3 rounded-field border border-[#E7C9BE] bg-[#FDF2EE] px-3 py-2.5 text-[12px] text-[#8E2420]">
              {error}
            </p>
          ) : null}

          <div className="mt-3 flex gap-2">
            <GhostButton onClick={() => { setAdding(false); setEditing(null); setError(null); }} className="flex-1">
              {t.admin.cancel}
            </GhostButton>
            <div className="flex-1">
              <PrimaryButton onClick={save} busy={busy} disabled={busy || !form.owner_name.trim()}>
                {busy ? t.admin.saving : t.admin.save}
              </PrimaryButton>
            </div>
          </div>
        </Card>
      ) : (
        <div className="mb-3">
          <DashedButton onClick={startAdd}>+ {t.admin.add}</DashedButton>
        </div>
      )}

      {houses.length > 0 ? (
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.common.search}
          className="min-h-tap mb-3 w-full rounded-field border border-field-line bg-field px-3 py-2.5 text-[14px]"
        />
      ) : null}

      <div className="flex flex-col gap-2">
        {shown.map((house) => (
          <Card key={house.id}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[14px] font-bold">
                  {house.house_no ? `${house.house_no} · ` : ""}{house.owner_name}
                </p>
                {house.street ? <p className="mt-0.5 text-[11.5px] text-muted">{house.street}</p> : null}
              </div>
              <div className="flex shrink-0 gap-1.5">
                <button onClick={() => startEdit(house)} className="rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold text-[#5C4A3E]">
                  {t.admin.edit}
                </button>
                <button onClick={() => remove(house.id)} className="rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold text-[#8E2420]">
                  ✕
                </button>
              </div>
            </div>
          </Card>
        ))}
        {shown.length === 0 ? <Card><p className="text-[13px] text-muted">{t.admin.empty}</p></Card> : null}
      </div>
    </AdminShell>
  );
}
