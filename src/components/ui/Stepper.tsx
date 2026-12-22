"use client";

import { useLang } from "@/i18n/LanguageProvider";

/**
 * The big plus/minus used for rangoli marks, prize places and gift counts.
 * `value` may be null, which shows a dash: a mark must never be pre-filled,
 * or a judge can save a score they never chose (D23 / spec 4.2).
 */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 100,
  size = "md",
  fallback = 80,
}: {
  value: number | null;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  size?: "md" | "lg";
  fallback?: number;
}) {
  const { t } = useLang();
  const current = value ?? fallback;

  const btn =
    size === "lg"
      ? "h-[54px] w-[54px] text-[26px]"
      : "h-[38px] w-[38px] text-[19px]";
  const number = size === "lg" ? "text-[56px]" : "text-[21px]";

  return (
    <div className={`flex items-center justify-center ${size === "lg" ? "gap-5" : "gap-3"}`}>
      <button
        type="button"
        aria-label={t.common.minus}
        onClick={() => onChange(Math.max(min, current - 1))}
        className={`${btn} shrink-0 rounded-full border-[1.5px] border-[#D9BE8E] bg-[#FFFCF5] leading-none text-maroon`}
      >
        &minus;
      </button>
      <span
        className={`${number} min-w-[2.5ch] text-center font-bold leading-none ${
          value === null ? "text-[#9C8468]" : "text-maroon"
        }`}
      >
        {value === null ? "—" : value}
      </span>
      <button
        type="button"
        aria-label={t.common.plus}
        onClick={() => onChange(Math.min(max, current + 1))}
        className={`${btn} shrink-0 rounded-full border-[1.5px] border-[#D9BE8E] bg-[#FFFCF5] leading-none text-maroon`}
      >
        +
      </button>
    </div>
  );
}
