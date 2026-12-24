import {
  getPublicEvent,
  getPublicProgramme,
  getPublicSettings,
} from "@/lib/db/public";
import Invitation from "./Invitation";
import { eventDates, programmeFromCompetitions, savedLines, str } from "@/lib/invite";
import { getPublicDonors } from "@/lib/db/donations";
import type { ProgrammeLine } from "./Invitation";

// The invitation is the link shared on WhatsApp, so it must show what is
// true now — a line the admin edits this morning belongs on it this
// morning.
export const revalidate = 60;

export default async function HomePage() {
  const event = await getPublicEvent();
  if (!event) return <Invitation lines={[]} settings={{}} />;

  const [{ categories, competitions }, settings, donors] = await Promise.all([
    getPublicProgramme(event.id),
    getPublicSettings(),
    getPublicDonors(),
  ]);

  const written = savedLines(settings.invite_lines);

  const lines: ProgrammeLine[] = written.length
    ? written.map((l) => ({
        when: l.whenTa + "\u0000" + l.whenEn,
        what: l.whatTa + "\u0000" + l.whatEn,
      }))
    : programmeFromCompetitions(competitions, categories);

  return (
    <Invitation
      lines={lines}
      donors={donors}
      dates={{
        ta: eventDates(event.start_date, event.end_date, "ta"),
        en: eventDates(event.start_date, event.end_date, "en"),
      }}
      settings={{
        eyebrowTa: str(settings.invite_eyebrow_ta),
        eyebrowEn: str(settings.invite_eyebrow_en),
        placeTa: str(settings.invite_place_ta),
        placeEn: str(settings.invite_place_en),
        titleTa: str(settings.invite_title_ta),
        titleEn: str(settings.invite_title_en),
        welcomeTa: str(settings.invite_welcome_ta),
        welcomeEn: str(settings.invite_welcome_en),
        headingTa: str(settings.invite_heading_ta),
        headingEn: str(settings.invite_heading_en),
        giftTa: str(settings.invite_gift_ta),
        giftEn: str(settings.invite_gift_en),
        closingTa: str(settings.invite_closing_ta),
        closingEn: str(settings.invite_closing_en),
        donorsTitleTa: str(settings.invite_donors_title_ta),
        donorsTitleEn: str(settings.invite_donors_title_en),
        donorsNoteTa: str(settings.invite_donors_note_ta),
        donorsNoteEn: str(settings.invite_donors_note_en),
        organiser: str(settings.invite_organiser),
        contact: str(settings.invite_contact),
        ctaTa: str(settings.invite_cta_ta),
        ctaEn: str(settings.invite_cta_en),
        ctaSubTa: str(settings.invite_cta_sub_ta),
        ctaSubEn: str(settings.invite_cta_sub_en),
      }}
    />
  );
}
