"use client";

import Link from "next/link";
import { useLang } from "@/i18n/LanguageProvider";
import { fill } from "@/i18n/fill";
import { AppShell, Card, HomeHeader, HomeNav, HomeSection, HomeTodo } from "@/components/ui";
import {
  IconCheck,
  IconEnter,
  IconHome,
  IconList,
  IconPerson,
  IconTeam,
  IconTrophy,
} from "@/components/ui/icons";
import type { CategoryRow } from "@/lib/db/competitions";
import { categoryLabel } from "@/app/admin/competitions/labels";

/** The two kinds that are registered before the game (D3). */
const NEEDS_REGISTRATION = new Set(["team", "registered_individual"]);

type Comp = {
  id: string;
  category_id: string;
  name_ta: string;
  name_en: string;
  max_prize_places: number;
  status: string;
  type: string;
  /** "15 ஜன · 9:00\u0000 15 Jan · 9:00", or null when no time is set. */
  when: string | null;
};

type Result = {
  competition_id: string;
  status: string;
  position: number | null;
  free_text_name: string | null;
};

type State = "todo" | "draft" | "sent" | "live";

export function OrganiserHome({
  name,
  competitions,
  categories,
  results,
  everything = false,
  judgeTeam = null,
}: {
  name: string;
  competitions: Comp[];
  categories: CategoryRow[];
  results: Result[];
  /** True for an admin, who is looking at every competition, not their own. */
  everything?: boolean;
  /** The judge team this person walks with, if any. (D102) */
  judgeTeam?: { id: string; name: string } | null;
}) {
  const { t, lang } = useLang();
  const en = lang === "en";

  const categoryById = new Map(categories.map((c) => [c.id, c]));

  /** Where one competition stands. Four states, one chip each. */
  function stateOf(id: string): State {
    const mine = results.filter((r) => r.competition_id === id);
    if (mine.length === 0) return "todo";
    if (mine.some((r) => r.status === "published")) return "live";
    if (mine.some((r) => r.status === "pending_approval")) return "sent";
    return "draft";
  }

  const chip: Record<State, { label: string; cls: string }> = {
    todo: { label: t.hub.orgChipTodo, cls: "bg-tint text-maroon" },
    draft: { label: t.entry.draft, cls: "bg-tint text-maroon" },
    sent: { label: t.hub.orgChipSent, cls: "bg-gold-tint text-[#9A6A12]" },
    live: { label: t.entry.published, cls: "bg-green-pale text-green" },
  };

  const states = competitions.map((c) => stateOf(c.id));
  const toRecord = competitions.filter((_, i) => states[i] === "todo" || states[i] === "draft");
  const sent = states.filter((s) => s === "sent").length;
  const live = states.filter((s) => s === "live").length;

  async function signOut() {
    await fetch("/api/auth/sign-out", { method: "POST" });
    window.location.assign("/login");
  }

  const nav = (
    <HomeNav
      current="/organiser"
      signOutLabel={t.nav.signOut}
      onSignOut={signOut}
      items={
        everything
          ? [
              /* An admin came here from their own home and must be able to
                 get back to it without the browser's back button. */
              { href: "/admin", label: t.admin.dash, icon: <IconHome size={20} /> },
              { href: "/organiser", label: t.entry.allCompetitions, icon: <IconList size={20} /> },
              { href: "/account", label: t.nav.account, icon: <IconPerson size={20} /> },
            ]
          : [
              { href: "/organiser", label: t.entry.myCompetitions, icon: <IconHome size={20} /> },
              { href: "/results", label: t.nav.results, icon: <IconList size={20} /> },
              { href: "/account", label: t.nav.account, icon: <IconPerson size={20} /> },
            ]
      }
    />
  );

  const header = (
    <HomeHeader
      crumb={everything ? t.entry.allCompetitions : t.entry.myCompetitions}
      greeting={t.hub.greeting}
      name={name}
      role={`${everything ? t.hub.roleAdmin : t.hub.roleOrganiser} · ${t.app.place.split(",")[0]}`}
      event={t.app.name}
      dates={t.app.dates}
      right={
        <p className="text-[11px] font-semibold leading-[1.3] text-[#F3C9A0]">
          {t.hub.totalLabel}
          <br />
          <b className="font-latin text-[19px] font-extrabold text-[#FFF3DF]">
            {competitions.length}
          </b>{" "}
          {t.hub.compsUnit}
        </p>
      }
    />
  );

  if (competitions.length === 0) {
    return (
      <AppShell>
        {header}
        <div className="grain flex-1 px-4 pb-6 pt-4">
          <Card tone="warm">
            <h2 className="text-[15px] font-extrabold">{t.hub.orgNone}</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-[#5C4A3E]">{t.hub.orgNoneBody}</p>
          </Card>
        </div>
        {nav}
      </AppShell>
    );
  }

  return (
    <AppShell>
      {header}

      <div className="grain flex-1 px-4 pb-6 pt-4">
        {/* Said plainly, because the admin is standing in for somebody and
            should know that what they write goes down in their own name. */}
        {everything ? (
          <Card tone="warm" className="mb-[13px]">
            <p className="text-[12.5px] leading-relaxed text-[#5C4A3E]">{t.entry.adminSeesAll}</p>
          </Card>
        ) : null}

        {/* They are on a kolam team as well as running a game, so the way
            to that round is on their own home screen. (D102) */}
        {judgeTeam ? (
          <Link
            href="/judge"
            className="mb-[13px] flex items-center justify-between gap-3 rounded-tile border border-[#E3C98F] bg-gold-tint px-3.5 py-3"
          >
            <span className="min-w-0">
              <span className="block text-[13.5px] font-extrabold text-ink">{t.hub.myJudgeTeam}</span>
              <span className="block text-[11.5px] text-[#5C4A3E]">
                {fill(t.hub.myJudgeTeamSub, { team: judgeTeam.name })}
              </span>
            </span>
            <span className="shrink-0 text-[13px] font-bold text-maroon">→</span>
          </Link>
        ) : null}

        {/* The next job, as a sentence and a button. An organiser who has
            just finished a race should not have to find it in a list. */}
        {toRecord.length > 0 ? (
          <HomeTodo
            icon={<IconEnter size={19} />}
            title={fill(t.hub.orgNextTitle, { n: toRecord.length })}
            body={t.hub.orgNextBody}
            action={t.hub.orgGo}
            href={`/organiser/${toRecord[0].id}`}
          />
        ) : null}

        {/* Where all of them stand, in one look. */}
        <div className="mt-[13px] grid grid-cols-3 gap-[9px]">
          <Count n={toRecord.length} label={t.hub.orgPending} tone="text-maroon" />
          <Count n={sent} label={t.hub.orgSent} tone="text-gold" />
          <Count n={live} label={t.hub.orgLive} tone="text-green" />
        </div>

        <HomeSection>{everything ? t.entry.allCompetitions : t.hub.orgMine}</HomeSection>

        <div className="flex flex-col gap-[11px]">
          {competitions.map((c, i) => {
            const state = states[i];
            const category = categoryById.get(c.category_id);
            const winners = results
              .filter((r) => r.competition_id === c.id && r.status === "published" && r.free_text_name)
              .slice(0, 3);

            return (
              <section
                key={c.id}
                className="overflow-hidden rounded-tile border border-line bg-card shadow-[0_1px_3px_#8E24200D]"
              >
                <div className="flex items-start gap-3 p-[14px] pb-[13px]">
                  <span
                    className={`flex h-11 w-11 flex-none items-center justify-center rounded-[13px] ${
                      state === "live"
                        ? "bg-green-pale text-green"
                        : NEEDS_REGISTRATION.has(c.type)
                          ? "bg-rose-pale text-maroon"
                          : "bg-gold-tint text-gold"
                    }`}
                  >
                    {state === "live" ? (
                      <IconCheck />
                    ) : NEEDS_REGISTRATION.has(c.type) ? (
                      <IconTeam />
                    ) : (
                      <IconTrophy />
                    )}
                  </span>

                  <div className="min-w-0 flex-1">
                    <h3 className="text-[16.5px] font-bold leading-[1.25]">
                      {en ? c.name_en : c.name_ta}
                    </h3>
                    <div className="mt-[6px] flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-[4px] text-[11px] font-extrabold ${chip[state].cls}`}
                      >
                        {chip[state].label}
                      </span>
                      {c.when ? <Meta>{pick(c.when, en)}</Meta> : null}
                      {category ? <Meta>{categoryLabel(category, lang)}</Meta> : null}
                    </div>
                    {winners.length > 0 ? (
                      <p className="mt-[7px] text-[12.5px] leading-[1.5] text-muted">
                        {winners.map((w) => `${w.position}. ${w.free_text_name}`).join("   ")}
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* The ways on, as bars along the bottom edge. Registration
                    is a different job from entering winners, and usually a
                    different day, so it gets its own way in rather than
                    hiding inside the winner screen. */}
                <div className="flex border-t border-line-soft">
                  <Act href={`/organiser/${c.id}`} strong={state === "todo" || state === "draft"}>
                    {state === "todo" || state === "draft"
                      ? `${t.entry.enterWinners} →`
                      : state === "sent"
                        ? t.hub.orgSeeEdit
                        : t.hub.orgLiveSub}
                  </Act>
                  {NEEDS_REGISTRATION.has(c.type) ? (
                    <Act href={`/register/${c.id}`}>{t.reg.title}</Act>
                  ) : null}
                </div>
              </section>
            );
          })}
        </div>
      </div>

      {nav}
    </AppShell>
  );
}

/** Both halves are "tamil\u0000english". */
function pick(pair: string, en: boolean) {
  const [ta, eng] = pair.split("\u0000");
  return en ? eng || ta : ta || eng;
}

function Count({ n, label, tone }: { n: number; label: string; tone: string }) {
  return (
    <div className="rounded-card border border-line bg-card px-2 pb-[11px] pt-3 text-center shadow-[0_1px_3px_#8E24200D]">
      <b className={`block font-latin text-[26px] font-extrabold leading-none tracking-[-1px] ${tone}`}>
        {n}
      </b>
      <small className="mt-1.5 block text-[11.5px] font-semibold leading-[1.3] text-muted">
        {label}
      </small>
    </div>
  );
}

function Meta({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-line bg-field px-2.5 py-[3px] text-[11.5px] font-semibold text-muted">
      {children}
    </span>
  );
}

function Act({
  href,
  strong = false,
  children,
}: {
  href: string;
  strong?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`flex min-h-tap flex-1 items-center justify-center px-2 py-[13px] text-center text-[13.5px] font-bold [&+&]:border-l [&+&]:border-line-soft ${
        strong ? "text-maroon" : "text-muted"
      }`}
    >
      {children}
    </Link>
  );
}
