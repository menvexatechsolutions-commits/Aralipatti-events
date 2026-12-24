"use client";

import Link from "next/link";
import { AppShell, Card, KolamRule, LanguageToggle } from "@/components/ui";
import { useLang } from "@/i18n/LanguageProvider";

/** Both halves are "tamil\u0000english". `when` may be empty. */
export type ProgrammeLine = { when: string; what: string };

export type InviteSettings = {
  eyebrowTa?: string;
  eyebrowEn?: string;
  placeTa?: string;
  placeEn?: string;
  titleTa?: string;
  titleEn?: string;
  welcomeTa?: string;
  welcomeEn?: string;
  headingTa?: string;
  headingEn?: string;
  giftTa?: string;
  giftEn?: string;
  closingTa?: string;
  closingEn?: string;
  donorsTitleTa?: string;
  donorsTitleEn?: string;
  donorsNoteTa?: string;
  donorsNoteEn?: string;
  organiser?: string;
  contact?: string;
  ctaTa?: string;
  ctaEn?: string;
  ctaSubTa?: string;
  ctaSubEn?: string;
};

/** Paise to rupees, grouped the Indian way: 1,00,000 not 100,000. */
function rupees(paise: number): string {
  const whole = Math.floor(paise / 100);
  const frac = paise % 100;
  const grouped = whole.toLocaleString("en-IN");
  return frac === 0 ? grouped : `${grouped}.${String(frac).padStart(2, "0")}`;
}

function pick(pair: string, en: boolean) {
  const [ta, eng] = pair.split("\u0000");
  return en ? eng || ta : ta || eng;
}

export type PublicDonors = {
  open: boolean;
  count: number;
  total: number;
  donors: { name: string; place: string | null; amount: number }[];
};

export default function Invitation({
  lines,
  settings,
  donors = { open: false, count: 0, total: 0, donors: [] },
  dates,
}: {
  lines: ProgrammeLine[];
  settings: InviteSettings;
  donors?: PublicDonors;
  /** From the event row, written out on the server. Falls back to the
      dictionary only when there is no event at all. (D70) */
  dates?: { ta: string; en: string };
}) {
  const { t, lang } = useLang();
  const en = lang === "en";

  const pickS = (eng?: string, ta?: string) => (en ? eng || ta : ta || eng) ?? "";
  // Every one of these is the admin's to write. The dictionary is only
  // the fallback for a setting nobody has filled in yet, so a half-set-up
  // event still reads as a poster rather than as a blank.
  const eyebrow = pickS(settings.eyebrowEn, settings.eyebrowTa) || t.invite.eyebrow;
  const place = pickS(settings.placeEn, settings.placeTa) || t.app.place;
  const title = pickS(settings.titleEn, settings.titleTa) || t.app.name;
  const welcome = pickS(settings.welcomeEn, settings.welcomeTa);
  const heading = pickS(settings.headingEn, settings.headingTa) || t.invite.programme;
  const gift = pickS(settings.giftEn, settings.giftTa);
  const closing = pickS(settings.closingEn, settings.closingTa);
  const donorsTitle =
    pickS(settings.donorsTitleEn, settings.donorsTitleTa) || t.donors.publicTitle;
  const donorsNote =
    pickS(settings.donorsNoteEn, settings.donorsNoteTa) || t.donors.publicThanks;
  const cta = pickS(settings.ctaEn, settings.ctaTa) || t.invite.cta;
  const ctaSub = pickS(settings.ctaSubEn, settings.ctaSubTa) || t.invite.ctaSub;

  return (
    <AppShell>
      <header className="shrink-0 bg-maroon-deep px-5 pb-[22px] pt-4 text-center text-[#FFF3DF]">
        <div className="flex justify-end">
          <LanguageToggle onDark />
        </div>

        <KolamRule className="mx-auto mt-0.5 block" stroke="#E7B65C" />

        <p className="mt-2.5 text-[11.5px] uppercase tracking-[2px] text-[#E7B65C]">
          {eyebrow}
        </p>
        <p className="mt-[7px] text-[15px] font-semibold text-[#F6D7A8]">{place}</p>
        <h1 className="mt-0.5 text-[36px] font-bold leading-[1.15] tracking-[-0.5px]">
          {title}
        </h1>
        <p className="mt-2 inline-block rounded-full border border-[#C4786F] px-4 py-1.5 text-[13px] font-semibold">
          {(en ? dates?.en : dates?.ta) || t.app.dates}
        </p>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-[18px] pb-3.5 pt-4">
        {welcome ? (
          <p className="text-center text-[13px] leading-[1.75] text-[#3D2F27]">{welcome}</p>
        ) : null}

        <h2 className="mb-[9px] mt-[18px] text-[13px] font-bold tracking-[0.3px]">
          {heading}
        </h2>

        <div className="rounded-card border border-line bg-white px-3.5 py-0.5">
          {lines.length === 0 ? (
            <p className="py-3 text-[12.5px] text-muted">{t.invite.timesLater}</p>
          ) : (
            lines.map((line, i) => (
              <div
                key={i}
                className={`flex gap-[11px] py-[11px] ${
                  i === lines.length - 1 ? "" : "border-b border-[#F3E9D8]"
                }`}
              >
                {pick(line.when, en) ? (
                  <span className="w-[74px] flex-none text-[11px] font-bold leading-[1.5] text-maroon">
                    {pick(line.when, en)}
                  </span>
                ) : null}
                <span className="text-[12.5px] leading-[1.5]">{pick(line.what, en)}</span>
              </div>
            ))
          )}
        </div>

        {lines.length > 0 && lines.every((l) => !pick(l.when, en)) ? (
          <p className="mt-2 text-center text-[11px] text-muted">{t.invite.timesLater}</p>
        ) : null}

        {gift ? (
          <Card tone="warm" className="mt-3 flex items-center gap-2 px-3 py-2.5">
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
              stroke="#8E2420"
              strokeWidth="1.8"
              aria-hidden="true"
              className="flex-none"
            >
              <rect x="3.5" y="8.5" width="17" height="12" rx="2" />
              <path d="M3.5 12.5h17M12 8.5V20.5" />
              <path d="M12 8.5S9.5 3.5 7 5.5s2 3 5 3 7-1 5-3-5 3-5 3" />
            </svg>
            <span className="text-[11.5px] leading-[1.5] text-[#5C4A3E]">{gift}</span>
          </Card>
        ) : null}

        {closing ? (
          <p className="mt-3 text-center text-[12.5px] leading-[1.7] text-[#3D2F27]">{closing}</p>
        ) : null}

        {/* The donation board. Shown only when the admin has opened it;
            names and amounts only, never a phone number. (D55) */}
        {donors.open && donors.donors.length > 0 ? (
          <Card className="mt-3.5">
            <p className="text-center text-[13px] font-bold text-ink">{donorsTitle}</p>
            <p className="mt-1 text-center text-[11px] leading-relaxed text-muted">
              {donorsNote}
            </p>
            <KolamRule className="my-2.5" />
            <ul className="flex flex-col gap-1.5">
              {donors.donors.map((d, i) => (
                <li key={`${d.name}-${i}`} className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate text-[12.5px] text-[#3D2F27]">
                    {d.name}
                    {d.place ? <span className="text-muted"> · {d.place}</span> : null}
                  </span>
                  <span className="shrink-0 text-[12.5px] font-semibold tabular-nums text-maroon">
                    ₹ {rupees(d.amount)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-2.5 flex items-baseline justify-between gap-3 border-t border-[#EEDFC8] pt-2">
              <span className="text-[12px] font-bold text-ink">{t.donors.received}</span>
              <span className="text-[14px] font-bold tabular-nums text-maroon">
                ₹ {rupees(donors.total)}
              </span>
            </div>
          </Card>
        ) : null}

        {settings.organiser || settings.contact ? (
          <p className="mt-3.5 text-center text-[11px] leading-[1.7] text-muted">
            {settings.organiser ? `${t.invite.organisedBy}: ${settings.organiser}` : null}
            {settings.organiser && settings.contact ? " · " : null}
            {settings.contact ? (
              <>
                {t.invite.contact}:{" "}
                <a href={`tel:${settings.contact}`} className="font-semibold text-maroon">
                  {settings.contact}
                </a>
              </>
            ) : null}
          </p>
        ) : null}
      </div>

      <div className="shrink-0 border-t border-[#EEDFC8] bg-cream px-[18px] pb-[18px] pt-3">
        <Link
          href="/results"
          className="flex h-[52px] items-center justify-center gap-2 rounded-card bg-maroon text-[14.5px] font-bold text-[#FFF3DF]"
        >
          <span>{cta}</span>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M5 12h13M13 6l6 6-6 6" />
          </svg>
        </Link>
        <p className="mt-2 text-center text-[10.5px] text-muted">{ctaSub}</p>

        {/* The way in for the people running the event. A button, not a
            quiet link: an organiser arriving at 7am should see it without
            looking, and nobody should have to be told a URL. It sits
            below the main action, so a villager reading the invitation is
            not led into a sign-in screen they have no account for. */}
        <Link
          href="/login"
          className="mt-2.5 flex h-11 items-center justify-center gap-1.5 rounded-btn border border-[#E2CFB2] bg-white text-[12.5px] font-bold text-maroon"
        >
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />
          </svg>
          {t.results.signIn}
        </Link>

      </div>
    </AppShell>
  );
}
