"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { AdminShell } from "@/components/AdminShell";
import { Card, DashedButton, Field, GhostButton, PrimaryButton, TamilName } from "@/components/ui";
import { fill } from "@/i18n/fill";
import { pickName } from "@/lib/tamil";
import { addHouse, removeHouse, updateHouse } from "./actions";

type House = { id: string; house_no: string | null; owner_name: string; owner_name_ta: string | null; street: string | null; owner_phone: string | null; status: string };

export function HousesScreen({ houses }: { houses: House[] }) {
  const { t, lang } = useLang();
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState({ house_no: "", owner_name: "", owner_name_ta: "", street: "", owner_phone: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const needle = query.trim().toLowerCase();
  const shown = needle
    ? houses.filter(
        (h) =>
          (h.house_no ?? "").toLowerCase().includes(needle) ||
          h.owner_name.toLowerCase().includes(needle) ||
          (h.owner_name_ta ?? "").toLowerCase().includes(needle) ||
          (h.street ?? "").toLowerCase().includes(needle) ||
          (h.owner_phone ?? "").includes(needle),
      )
    : houses;

  function startAdd() {
    setForm({ house_no: "", owner_name: "", owner_name_ta: "", street: houses.at(-1)?.street ?? "", owner_phone: "" });
    setEditing(null);
    setAdding(true);
    setError(null);
  }

  function startEdit(house: House) {
    setForm({ house_no: house.house_no ?? "", owner_name: house.owner_name, owner_name_ta: house.owner_name_ta ?? "", street: house.street ?? "", owner_phone: house.owner_phone ?? "" });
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
    else { setForm({ house_no: "", owner_name: "", owner_name_ta: "", street: form.street, owner_phone: "" }); }
    router.refresh();
  }

  async function remove(id: string) {
    const result = await removeHouse(id);
    setRemoving(null);
    if ("error" in result && result.error) { setError(result.error); return; }
    router.refresh();
  }

  /** Which house is being asked about before it is removed. */
  const [removing, setRemoving] = useState<string | null>(null);

  const open = adding || editing !== null;

  return (
    <AdminShell
      title={t.admin.houses}
      back="/admin"
      sub={`${houses.length} ${
        lang === "ta"
          ? houses.length === 1 ? "வீடு" : "வீடுகள்"
          : houses.length === 1 ? "house" : "houses"
      }`}
    >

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
              onChange={(e) => setForm({ ...form, owner_name: e.target.value, owner_name_ta: "" })}
            />
            {/* Typed in English? Here is the Tamil spelling, to keep or
                to correct. Nothing is written until it is tapped. (D109) */}
            <TamilName
              from={form.owner_name}
              value={form.owner_name_ta}
              onChange={(v) => setForm({ ...form, owner_name_ta: v })}
            />
          </div>
          {/* The mobile number field is hidden for now (D60). The column
              and the code that writes it are untouched, so it comes back
              by restoring this block. */}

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
                  {house.house_no ? `${house.house_no} · ` : ""}{pickName(lang, house.owner_name, house.owner_name_ta)}
                </p>
                {house.street ? <p className="mt-0.5 text-[11.5px] text-muted">{house.street}</p> : null}
              </div>
              {removing === house.id ? null : (
                <div className="flex shrink-0 gap-1.5">
                  <button
                    onClick={() => startEdit(house)}
                    className="min-h-[36px] rounded-full border border-field-line px-3 text-[11.5px] font-bold text-[#5C4A3E]"
                  >
                    {t.admin.edit}
                  </button>
                  <button
                    onClick={() => setRemoving(house.id)}
                    aria-label={t.houses.removeAsk}
                    className="flex min-h-[36px] w-[36px] items-center justify-center rounded-full border border-field-line text-[#8E2420]"
                  >
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                      <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                  </button>
                </div>
              )}
            </div>

            {removing === house.id ? (
              <div className="mt-3 rounded-field border border-[#E9C98F] bg-[#FFF8EC] p-3">
                <p className="text-[12.5px] font-bold leading-snug">
                  {fill(t.houses.removeAskName, { name: house.owner_name })}
                </p>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#6B5340]">
                  {t.houses.removeWhat}
                </p>
                <div className="mt-2.5 flex gap-2">
                  <GhostButton onClick={() => setRemoving(null)} className="flex-1 text-[12.5px]">
                    {t.admin.keepIt}
                  </GhostButton>
                  <button
                    type="button"
                    onClick={() => remove(house.id)}
                    className="min-h-tap flex-1 rounded-btn bg-maroon text-[12.5px] font-bold text-[#FFF3DF]"
                  >
                    {t.houses.removeDo}
                  </button>
                </div>
              </div>
            ) : null}
          </Card>
        ))}
        {shown.length === 0 ? <Card><p className="text-[13px] text-muted">{t.admin.empty}</p></Card> : null}
      </div>
    </AdminShell>
  );
}
