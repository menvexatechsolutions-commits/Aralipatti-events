import type { ProgrammeLine } from "@/app/Invitation";

const IST = "Asia/Kolkata";
const MONTH_TA: Record<string, string> = {
  Jan: "ஜன", Feb: "பிப்", Mar: "மார்", Apr: "ஏப்", May: "மே", Jun: "ஜூன்",
  Jul: "ஜூலை", Aug: "ஆக", Sep: "செப்", Oct: "அக்", Nov: "நவ", Dec: "டிச",
};

/**
 * "15 ஜன · 7:00\u0000 15 Jan · 7:00" — both languages, village time.
 *
 * Formatted on the server with a fixed timezone, never in the browser. A
 * relative opening the invitation from Singapore or Dubai must read the
 * hour the competition starts in Aralipatti, not their own.
 */
export function slotLabel(iso: string): string {
  const d = new Date(iso);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST, day: "numeric", month: "short", hour: "numeric",
    minute: "2-digit", hour12: false,
  }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const day = get("day");
  const month = get("month");
  const time = `${Number(get("hour"))}:${get("minute")}`;
  return `${day} ${MONTH_TA[month] ?? month} · ${time}\u0000${day} ${month} · ${time}`;
}

export function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}

/** The admin's own lines, when they have written any. */
type SavedLine = { whenTa: string; whenEn: string; whatTa: string; whatEn: string };

export function savedLines(v: unknown): SavedLine[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((row) => {
    if (typeof row !== "object" || row === null) return [];
    const r = row as Record<string, unknown>;
    const line = {
      whenTa: str(r.whenTa), whenEn: str(r.whenEn),
      whatTa: str(r.whatTa), whatEn: str(r.whatEn),
    };
    return line.whatTa || line.whatEn ? [line] : [];
  });
}

/**
 * The competitions, grouped by start time. This is only the fallback for
 * an invitation nobody has written yet, and the starting point the admin
 * can pull into the editor — not the invitation itself.
 */
export function programmeFromCompetitions(
  competitions: { name_ta: string; name_en: string; scheduled_at: string | null; category_id: string }[],
  categories: { id: string; name_ta: string; name_en: string }[],
): ProgrammeLine[] {
  const scheduled = competitions
    .filter((c) => c.scheduled_at)
    .sort((a, b) => (a.scheduled_at! < b.scheduled_at! ? -1 : 1));

  if (scheduled.length > 0) {
    const bySlot = new Map<string, Set<string>>();
    for (const c of scheduled) {
      const slot = slotLabel(c.scheduled_at!);
      if (!bySlot.has(slot)) bySlot.set(slot, new Set());
      // A Set, because "running race" exists once per age group and six
      // identical lines is not a programme.
      bySlot.get(slot)!.add(c.name_ta + "\u0000" + c.name_en);
    }
    return [...bySlot.entries()].map(([when, names]) => ({
      when,
      what: [...names].map((n) => n.split("\u0000")[0]).join(" · ")
        + "\u0000"
        + [...names].map((n) => n.split("\u0000")[1] || n.split("\u0000")[0]).join(" · "),
    }));
  }

  const catById = new Map(categories.map((c) => [c.id, c]));
  const byCat = new Map<string, Set<string>>();
  for (const c of competitions) {
    const cat = catById.get(c.category_id);
    if (!cat) continue;
    const key = cat.name_ta + "\u0000" + cat.name_en;
    if (!byCat.has(key)) byCat.set(key, new Set());
    byCat.get(key)!.add(c.name_ta + "\u0000" + c.name_en);
  }
  return [...byCat.entries()].map(([when, names]) => ({
    when,
    what: [...names].map((n) => n.split("\u0000")[0]).join(" · ")
      + "\u0000"
      + [...names].map((n) => n.split("\u0000")[1] || n.split("\u0000")[0]).join(" · "),
  }));
}


/**
 * The dates on the invitation, written out in both languages.
 *
 * They used to be a line of fixed text in the dictionary, which meant
 * the admin could change the event's dates and the poster everyone
 * reads would carry on saying the old ones. They come from the event
 * row now. (D70)
 *
 * Formatted on the server, like the programme times, so a phone with its
 * clock on the wrong continent still shows the village's dates (D38).
 * A `date` column has no time in it, so it is read in UTC: giving it a
 * zone is how the 15th becomes the 14th.
 */
export function eventDates(
  start: string | null,
  end: string | null,
  lang: "ta" | "en",
): string {
  if (!start) return "";

  const locale = lang === "ta" ? "ta-IN" : "en-IN";
  const d1 = new Date(`${start}T00:00:00Z`);
  const d2 = end ? new Date(`${end}T00:00:00Z`) : d1;

  const day = (d: Date) =>
    new Intl.DateTimeFormat(locale, { day: "numeric", timeZone: "UTC" }).format(d);
  const monthYear = (d: Date) =>
    new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(d);

  if (d1.getTime() === d2.getTime()) return `${day(d1)} ${monthYear(d1)}`;

  // Same month: "15–16 January 2027" rather than saying January twice.
  if (d1.getUTCMonth() === d2.getUTCMonth() && d1.getUTCFullYear() === d2.getUTCFullYear()) {
    return `${day(d1)}\u2013${day(d2)} ${monthYear(d1)}`;
  }
  return `${day(d1)} ${monthYear(d1)} \u2013 ${day(d2)} ${monthYear(d2)}`;
}
