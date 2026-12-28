"use client";

import { useState } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { fill } from "@/i18n/fill";
import {
  AppShell,
  DaysLeft,
  HomeGrid,
  HomeHeader,
  HomeHero,
  HomeNav,
  HomeSection,
  HomeTile,
  HomeTodo,
} from "@/components/ui";
import {
  IconGift,
  IconHome,
  IconHouse,
  IconKolam,
  IconList,
  IconPeople,
  IconPerson,
  IconPersonAsking,
  IconPrint,
  IconQr,
  IconTrophy,
  IconWarn,
} from "@/components/ui/icons";

export type AdminCounts = {
  competitions: number;
  unassigned: number;
  people: number;
  houses: number;
  teamsDone: number;
  teamsAll: number;
  waiting: number;
  donors: number;
  donorTotal: number;
  requests: number;
};

/** Paise to rupees, short enough for a tile: 4800000 -> "₹48,000". */
function rupees(paise: number): string {
  return `₹${Math.floor(paise / 100).toLocaleString("en-IN")}`;
}

export function AdminDashboard({
  name,
  counts,
  event,
  judgeTeam,
}: {
  name: string;
  counts: AdminCounts;
  event: { name: string; dates: { ta: string; en: string }; daysLeft: number };
  /** The team this admin walks with, if the admin put themselves on one. */
  judgeTeam: { id: string; name: string } | null;
}) {
  const { t, lang } = useLang();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    await fetch("/api/auth/sign-out", { method: "POST" });
    window.location.assign("/login");
  }

  return (
    <AppShell>
      <HomeHeader
        crumb={t.admin.dash}
        greeting={t.hub.greeting}
        name={name}
        role={`${t.hub.roleAdmin} · ${t.app.place.split(",")[0]}`}
        event={event.name}
        dates={lang === "en" ? event.dates.en : event.dates.ta}
        right={
          event.daysLeft > 0 ? (
            <DaysLeft label={t.hub.daysLabel} days={event.daysLeft} unit={t.hub.daysUnit} />
          ) : (
            <span className="text-[12px] font-bold text-gold-warm">{t.hub.started}</span>
          )
        }
      />

      <div className="grain flex-1 px-4 pb-6 pt-4">
        {/*
          What to do, before what exists. A menu waits for you to know
          what you want; an unassigned competition on the morning of the
          15th is the one mistake that cannot be fixed from a phone.
        */}
        {counts.unassigned > 0 ? (
          <HomeTodo
            icon={<IconWarn size={19} />}
            title={fill(t.hub.noOrganiserTitle, { n: counts.unassigned })}
            body={t.hub.noOrganiserBody}
            action={t.hub.fixNow}
            href="/admin/competitions"
          />
        ) : null}

        <HomeSection>{t.hub.todayDo}</HomeSection>
        <HomeGrid>
          <HomeHero
            href="/admin/approvals"
            count={counts.waiting}
            title={t.entry.queue}
            sub={t.hub.approveSub}
          />

          {/* Only when this admin is actually on a team. Otherwise the
              judge screen opens on nothing. (D102) */}
          {judgeTeam ? (
            <HomeTile
              href="/judge"
              icon={<IconKolam />}
              tone="gold"
              title={t.hub.myJudgeTeam}
              sub={fill(t.hub.myJudgeTeamSub, { team: judgeTeam.name })}
            />
          ) : null}

          <HomeTile
            href="/admin/rangoli"
            icon={<IconKolam />}
            tone="maroon"
            count={`${counts.teamsDone}/${counts.teamsAll}`}
            title={t.rangoli.title}
            sub={fill(t.hub.teamsDone, { done: counts.teamsDone, all: counts.teamsAll })}
          />

          <HomeTile
            href="/admin/competitions"
            icon={<IconTrophy />}
            tone="gold"
            count={counts.competitions}
            title={t.admin.competitions}
            sub={t.hub.compSub}
          />
        </HomeGrid>

        <HomeSection>{t.hub.setup}</HomeSection>
        <HomeGrid>
          <HomeTile
            href="/admin/people"
            icon={<IconPeople />}
            tone="indigo"
            count={counts.people}
            title={t.admin.people}
            sub={t.hub.peopleSub}
          />

          <HomeTile
            href="/admin/houses"
            icon={<IconHouse />}
            tone="maroon"
            count={counts.houses}
            title={t.admin.houses}
            sub={t.hub.housesSub}
          />

          <HomeTile
            href="/admin/requests"
            icon={<IconPersonAsking />}
            tone="green"
            count={counts.requests}
            title={t.requests.title}
            sub={
              counts.requests > 0
                ? fill(t.hub.requestsWaiting, { n: counts.requests })
                : t.hub.requestsNone
            }
          />

          <HomeTile
            href="/admin/donors"
            icon={<IconGift />}
            tone="gold"
            count={counts.donors}
            title={t.hub.donorsTile}
            sub={fill(t.hub.donorsSub, { amount: rupees(counts.donorTotal) })}
          />
        </HomeGrid>

        <HomeSection>{t.hub.sharePrint}</HomeSection>
        <HomeGrid>
          <HomeTile
            href="/admin/share"
            icon={<IconQr />}
            tone="indigo"
            pill="QR"
            title={t.nav.publicPage}
            sub={t.hub.shareSub}
          />

          <HomeTile
            href="/admin/export"
            icon={<IconPrint />}
            tone="maroon"
            pill="PDF"
            title={t.hub.printTile}
            sub={t.hub.printSub}
          />
        </HomeGrid>
      </div>

      <HomeNav
        current="/admin"
        signOutLabel={t.nav.signOut}
        onSignOut={signOut}
        busy={busy}
        items={[
          { href: "/admin", label: t.admin.dash, icon: <IconHome size={20} /> },
          { href: "/results", label: t.nav.results, icon: <IconList size={20} /> },
          { href: "/account", label: t.nav.account, icon: <IconPerson size={20} /> },
        ]}
      />
    </AppShell>
  );
}
