import type { CategoryRow } from "@/lib/db/competitions";

/**
 * How a category reads on screen. The age range is spelled out rather than
 * left as "Under 10", because "Under 15" now means ages 10 to 15 (D8) and
 * the label alone would be misleading.
 */
export function categoryLabel(category: CategoryRow, lang: "ta" | "en"): string {
  const base = lang === "ta" ? category.name_ta : category.name_en;
  if (category.kind !== "kids") return base;
  if (category.age_min == null || category.age_max == null) return base;
  return `${base} (${category.age_min}–${category.age_max})`;
}
