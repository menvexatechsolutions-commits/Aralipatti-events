"use client";

import Link from "next/link";
import {
  AppShell,
  Card,
  KolamRule,
  ProgrammeDay,
  ProgrammeItem,
  PublicMast,
  PublicNav,
} from "@/components/ui";
import { ShareButton } from "@/components/ShareButton";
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

  // The programme, cut into days. `when` arrives as "15 Jan . 7:00",
  // so the part before the dot is the day and the part after is the
  // time. A line the admin wrote by hand may have neither, and still
  // has to render.
  const items = lines.map((line) => {
    const when = pick(line.when, en);
    const bits = when.split("\u00b7").map((b) => b.trim());
    const hasBoth = bits.length === 2;
    return {
      day: hasBoth ? bits[0] : null,
      time: hasBoth ? bits[1] : when || null,
      what: pick(line.what, en),
    };
  });

  return (
    <AppShell fixed>
      <PublicMast
        eyebrow={eyebrow}
        place={place}
        title={title}
        dates={(en ? dates?.en : dates?.ta) || t.app.dates}
      />

      <div className="grain min-h-0 flex-1 overflow-y-auto px-[18px] pb-4 pt-4">
        {welcome ? (
          <p className="text-center text-[13.5px] leading-[1.8] text-[#3D2F27]">{welcome}</p>
        ) : null}

        <KolamRule className="mx-auto my-3.5 block" />

        {/* The one thing most people came for. It sits above the
            programme, not under it, because somebody opening this on the
            afternoon of the 15th wants the winners, not the timetable. */}
        <Link
          href="/results"
          className="flex items-center gap-3 overflow-hidden rounded-tile bg-gradient-to-br from-maroon to-[#A02C27] px-4 py-[15px] text-[#FFF3DF] shadow-[0_3px_12px_#8E242033]"
        >
          <span className="flex h-[42px] w-[42px] flex-none items-center justify-center rounded-[13px] bg-white/15">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" />
              <path d="M7 5.5H4.5V7a3.5 3.5 0 0 0 3 3.4M17 5.5h2.5V7a3.5 3.5 0 0 1-3 3.4" />
              <path d="M12 14v3.5M8.5 20.5h7" />
            </svg>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-extrabold leading-tight">{cta}</span>
            <span className="mt-[3px] block text-[11.5px] leading-snug text-[#F3C9A0]">{ctaSub}</span>
          </span>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true" className="flex-none">
            <path d="M9 6l6 6-6 6" />
          </svg>
        </Link>

        <h2 className="mb-1 mt-5 text-[14px] font-extrabold tracking-[0.2px]">{heading}</h2>

        {items.length === 0 ? (
          <Card className="mt-2">
            <p className="text-[12.5px] text-muted">{t.invite.timesLater}</p>
          </Card>
        ) : (
          <div className="mt-1.5">
            {items.map((it, i) => {
              const newDay = it.day && it.day !== items[i - 1]?.day;
              return (
                <div key={i}>
                  {newDay ? <ProgrammeDay label={it.day!} /> : null}
                  <ProgrammeItem
                    time={it.time}
                    what={it.what}
                    last={i === items.length - 1 || Boolean(items[i + 1]?.day && items[i + 1]?.day !== it.day)}
                  />
                </div>
              );
            })}
          </div>
        )}

        {items.length > 0 && items.every((it) => !it.time) ? (
          <p className="mt-1 text-center text-[11px] text-muted">{t.invite.timesLater}</p>
        ) : null}

        {gift ? (
          <Card tone="warm" className="mt-4 flex items-center gap-2.5">
            <span className="flex h-9 w-9 flex-none items-center justify-center rounded-[11px] bg-white">
              <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="#8E2420" strokeWidth="1.8" aria-hidden="true">
                <rect x="3.5" y="8.5" width="17" height="12" rx="2" />
                <path d="M3.5 12.5h17M12 8.5V20.5" />
                <path d="M12 8.5S9.5 3.5 7 5.5s2 3 5 3 7-1 5-3-5 3-5 3" />
              </svg>
            </span>
            <span className="text-[12px] leading-[1.6] text-[#5C4A3E]">{gift}</span>
          </Card>
        ) : null}

        {closing ? (
          <>
            <KolamRule className="mx-auto mb-2.5 mt-4 block" />
            <p className="text-center text-[13px] leading-[1.75] text-[#3D2F27]">{closing}</p>
          </>
        ) : null}

        {/* The donation board. Shown only when the admin has opened it;
            names and amounts only, never a phone number. (D55) */}
        {donors.open && donors.donors.length > 0 ? (
          <Card className="mt-4">
            <p className="text-center text-[14px] font-extrabold text-ink">{donorsTitle}</p>
            <p className="mt-1 text-center text-[11.5px] leading-relaxed text-muted">
              {donorsNote}
            </p>
            <KolamRule className="mx-auto my-2.5 block" />
            <ul className="flex flex-col gap-2">
              {donors.donors.map((d, i) => (
                <li key={`${d.name}-${i}`} className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate text-[12.5px] text-[#3D2F27]">
                    {d.name}
                    {d.place ? <span className="text-muted"> · {d.place}</span> : null}
                  </span>
                  <span className="shrink-0 font-latin text-[12.5px] font-bold tabular-nums text-maroon">
                    ₹ {rupees(d.amount)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-2.5 flex items-baseline justify-between gap-3 border-t border-line pt-2.5">
              <span className="text-[12.5px] font-bold text-ink">{t.donors.received}</span>
              <span className="font-latin text-[15px] font-extrabold tabular-nums text-maroon">
                ₹ {rupees(donors.total)}
              </span>
            </div>
          </Card>
        ) : null}

        {/* An invitation is made to be passed on. Before this the only
            way was to copy the address out of the browser bar, which on
            a village phone means it does not get passed on at all. */}
        <div className="mt-4">
          <ShareButton
            title={title}
            text={`${title} \u00b7 ${place}`}
            label={t.pub.shareDo}
            sub={t.pub.shareSub}
            copied={t.pub.shareCopied}
          />
        </div>

        {settings.organiser || settings.contact ? (
          <p className="mt-4 text-center text-[11.5px] leading-[1.75] text-muted">
            {settings.organiser ? `${t.invite.organisedBy}: ${settings.organiser}` : null}
            {settings.organiser && settings.contact ? <br /> : null}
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

      <PublicNav
        here="invitation"
        invitation={t.pub.invitation}
        results={t.pub.results}
        signIn={t.pub.signIn}
      />
    </AppShell>
  );
}
