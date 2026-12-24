import { headers } from "next/headers";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { getSessionUser } from "@/lib/auth/session";
import { getPublicSettings, getPublicEvent } from "@/lib/db/public";
import { savedLines } from "@/lib/invite";
import ShareScreen from "./ShareScreen";

export const dynamic = "force-dynamic";

export default async function SharePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/");

  // The QR is drawn here, on our own server. Handing the URL to a QR
  // website would mean telling a third party where the village's results
  // live.
  //
  // The host comes from Vercel's production URL when there is one, not
  // from the request. Otherwise an admin who happened to open a preview
  // deployment would print a poster whose QR points at the preview — and
  // a printed QR cannot be corrected once it is on a wall.
  const event = await getPublicEvent();

  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  let url: string;
  if (production) {
    url = `https://${production}/`;
  } else {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
    const proto = host.startsWith("localhost") ? "http" : "https";
    url = `${proto}://${host}/`;
  }

  const qr = await QRCode.toString(url, {
    type: "svg",
    errorCorrectionLevel: "M",   // survives a crease in a printed poster
    margin: 1,
    color: { dark: "#2B211C", light: "#FFFFFF" },
  });

  const s = await getPublicSettings();
  const str = (v: unknown) => (typeof v === "string" ? v : "");

  return (
    <ShareScreen
      event={event ? { name: event.name, start_date: event.start_date, end_date: event.end_date } : null}
      url={url}
      qr={qr}
      values={{
        invite_eyebrow_ta: str(s.invite_eyebrow_ta),
        invite_eyebrow_en: str(s.invite_eyebrow_en),
        invite_place_ta: str(s.invite_place_ta),
        invite_place_en: str(s.invite_place_en),
        invite_title_ta: str(s.invite_title_ta),
        invite_title_en: str(s.invite_title_en),
        invite_welcome_ta: str(s.invite_welcome_ta),
        invite_welcome_en: str(s.invite_welcome_en),
        invite_heading_ta: str(s.invite_heading_ta),
        invite_heading_en: str(s.invite_heading_en),
        invite_gift_ta: str(s.invite_gift_ta),
        invite_gift_en: str(s.invite_gift_en),
        invite_closing_ta: str(s.invite_closing_ta),
        invite_closing_en: str(s.invite_closing_en),
        invite_donors_title_ta: str(s.invite_donors_title_ta),
        invite_donors_title_en: str(s.invite_donors_title_en),
        invite_donors_note_ta: str(s.invite_donors_note_ta),
        invite_donors_note_en: str(s.invite_donors_note_en),
        invite_organiser: str(s.invite_organiser),
        invite_contact: str(s.invite_contact),
        invite_cta_ta: str(s.invite_cta_ta),
        invite_cta_en: str(s.invite_cta_en),
        invite_cta_sub_ta: str(s.invite_cta_sub_ta),
        invite_cta_sub_en: str(s.invite_cta_sub_en),
      }}
      lines={savedLines(s.invite_lines)}
    />
  );
}
