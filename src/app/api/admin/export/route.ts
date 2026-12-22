import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/session";
import { getPrizeList } from "@/lib/db/export";

/**
 * The whole winner list as a CSV.
 *
 * Admin only. It carries every approved winner in one file, which is more
 * than the public page shows in any one place, and it is the file most
 * likely to be forwarded on. Keeping it behind the admin's own account
 * means the forwarding is a decision somebody made.
 */
export async function GET(request: Request) {
  // `requireRole` returns { user } or { denied } — never null. Writing
  // `if (!user)` here looked like a guard and was not one: the object is
  // always truthy, so the check never fired and the route answered
  // everybody. It only ever returned what the public could already read,
  // because the query runs as the caller, but a guard that does nothing
  // is worse than no guard: it stops anyone looking again.
  const gate = await requireRole("admin");
  if ("denied" in gate) return gate.denied;

  const lang = new URL(request.url).searchParams.get("lang") === "en" ? "en" : "ta";
  const rows = await getPrizeList(lang);

  // Excel reads a plain comma file in the system codepage and turns Tamil
  // into rubbish. A byte-order mark tells it the file is UTF-8.
  const BOM = "\uFEFF";

  const esc = (v: string | number | null) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  const header = lang === "en"
    ? ["Category", "Competition", "Place", "Name", "Father's name", "Team", "Prize"]
    : ["பிரிவு", "போட்டி", "இடம்", "பெயர்", "தந்தை பெயர்", "அணி", "பரிசு"];

  const lines = [
    header.join(","),
    ...rows.map((r) =>
      [
        esc(r.category),
        esc(r.competition),
        r.position,
        esc(r.name),
        esc(r.father),
        esc(r.team),
        esc(r.big ? (lang === "en" ? "Prize" : "பரிசு") : (lang === "en" ? "Gift" : "ஊக்கப் பரிசு")),
      ].join(","),
    ),
  ];

  const today = new Date().toISOString().slice(0, 10);

  return new NextResponse(BOM + lines.join("\r\n"), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="aralipatti-winners-${today}.csv"`,
      // Not a page to be cached by anything between here and the phone.
      "cache-control": "no-store",
    },
  });
}
