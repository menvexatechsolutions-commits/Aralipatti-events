"use client";

import { useEffect, useState } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { hasLatinLetters, looksTamil, toTamil } from "@/lib/tamil";

/**
 * The Tamil spelling of a name somebody typed in English.
 *
 * It appears under the name box as soon as there is something to spell,
 * and it never writes anything by itself: the guess sits there until a
 * person taps it, and they can edit it first. A wrong name on the
 * winner list is worse than an English one, and no software can know
 * whether "Meenal" is மீனல், மீனா or மீனாள் (D109).
 *
 * Nothing leaves the phone. The spelling is worked out here.
 */
export function TamilName({
  from,
  value,
  onChange,
}: {
  /** What was typed in the name box. */
  from: string;
  /** The Tamil spelling as it stands, or empty. */
  value: string;
  onChange: (v: string) => void;
}) {
  const { t } = useLang();
  const [editing, setEditing] = useState(false);
  const [guess, setGuess] = useState("");

  useEffect(() => {
    const name = from.trim();
    // Nothing to do when it is already in Tamil, or when there is
    // nothing there yet.
    setGuess(name && hasLatinLetters(name) && !looksTamil(name) ? toTamil(name) : "");
  }, [from]);

  // A name already confirmed, shown back so it can be changed.
  if (value) {
    return (
      <div className="mt-1.5 flex items-center gap-2">
        {editing ? (
          <input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onBlur={() => setEditing(false)}
            autoFocus
            aria-label={t.tamilName.label}
            className="min-h-[40px] flex-1 rounded-field border border-field-line bg-field px-3 text-[15px]"
          />
        ) : (
          <>
            <span className="flex-1 truncate text-[14px] font-bold text-ink">{value}</span>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="text-[11.5px] font-bold text-maroon underline"
            >
              {t.admin.edit}
            </button>
            <button
              type="button"
              onClick={() => onChange("")}
              className="text-[11.5px] font-bold text-muted underline"
            >
              {t.admin.cancel}
            </button>
          </>
        )}
      </div>
    );
  }

  if (!guess) return null;

  return (
    <button
      type="button"
      onClick={() => onChange(guess)}
      className="mt-1.5 flex w-full items-center gap-2 rounded-field border border-dashed border-[#E0CBA8] bg-[#FFFCF5] px-3 py-2 text-left"
    >
      <span className="text-[11px] font-bold text-muted">{t.tamilName.label}</span>
      <span className="flex-1 truncate text-[15px] font-bold text-ink">{guess}</span>
      <span className="flex-none text-[11.5px] font-bold text-maroon">{t.tamilName.use}</span>
    </button>
  );
}
