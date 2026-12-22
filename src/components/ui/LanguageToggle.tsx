"use client";

import { useLang } from "@/i18n/LanguageProvider";
import { dictionaries, type Lang } from "@/i18n/dictionaries";

const base =
  "px-3.5 py-1.5 text-xs font-semibold transition-colors min-h-[32px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon";

/** Switches the whole interface. One language shows at a time (D20). */
export function LanguageToggle({ onDark = false }: { onDark?: boolean }) {
  const { lang, setLang } = useLang();

  const cls = (value: Lang) =>
    value === lang
      ? `${base} ${onDark ? "bg-gold-pale text-maroon-deep" : "bg-maroon text-cream"} font-bold`
      : `${base} ${onDark ? "bg-transparent text-tint" : "bg-card text-muted"}`;

  return (
    <div
      className={`flex shrink-0 overflow-hidden rounded-full border ${
        onDark ? "border-bronze" : "border-field-line bg-card"
      }`}
    >
      <button type="button" onClick={() => setLang("ta")} className={cls("ta")} aria-pressed={lang === "ta"}>
        {dictionaries.ta.lang.tamil}
      </button>
      <button type="button" onClick={() => setLang("en")} className={cls("en")} aria-pressed={lang === "en"}>
        {dictionaries.ta.lang.english}
      </button>
    </div>
  );
}
