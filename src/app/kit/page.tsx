"use client";

import { useState } from "react";
import {
  AppShell,
  ApproveButton,
  Card,
  CardTitle,
  DashedButton,
  Field,
  GhostButton,
  PlaceBadge,
  PrimaryButton,
  ProgressBar,
  ScreenBody,
  ScreenHeader,
  StatusChip,
  Stepper,
} from "@/components/ui";
import { useLang } from "@/i18n/LanguageProvider";

/**
 * Component gallery. Not part of the app the village sees — it exists so each
 * component can be checked against its prototype artboard before screens are
 * built on top of it.
 */
export default function KitPage() {
  const { t } = useLang();
  const [mark, setMark] = useState<number | null>(null);
  const [places, setPlaces] = useState<number>(5);

  return (
    <AppShell>
      <ScreenHeader title={t.shell.kit} subtitle={t.app.name} backHref="/" />
      <ScreenBody>
        <Card>
          <CardTitle sub={t.categories.ageHelp}>{t.categories.kids}</CardTitle>
          <div className="mt-3 flex flex-wrap gap-2">
            <StatusChip>{t.categories.under5}</StatusChip>
            <StatusChip tone="waiting">{t.categories.under10}</StatusChip>
            <StatusChip tone="pending">{t.categories.under15}</StatusChip>
            <StatusChip tone="done">{t.common.done}</StatusChip>
            <StatusChip tone="dark">{t.categories.open}</StatusChip>
          </div>
        </Card>

        <Card>
          <CardTitle sub={t.categories.adultHelp}>{t.nav.results}</CardTitle>
          <div className="mt-3 flex items-center gap-3">
            <PlaceBadge place={1} />
            <PlaceBadge place={2} />
            <PlaceBadge place={3} />
            <PlaceBadge place={4} motivational />
            <PlaceBadge place={5} motivational />
          </div>
        </Card>

        <Card>
          <CardTitle>{t.nav.rangoli}</CardTitle>
          <p className="mb-2 mt-3 text-[11.5px] text-muted">46 / 120</p>
          <ProgressBar value={46} max={120} />
          <div className="mt-5">
            <Stepper value={mark} onChange={setMark} size="lg" min={0} max={100} />
          </div>
        </Card>

        <Card>
          <CardTitle>{t.nav.events}</CardTitle>
          <div className="mt-3 flex items-center justify-between">
            <span className="text-[12px]">{t.common.add}</span>
            <Stepper value={places} onChange={setPlaces} min={1} max={10} fallback={3} />
          </div>
        </Card>

        <Card>
          <Field id="demo-name" label={t.common.search} placeholder={t.common.search} />
        </Card>

        <div className="flex flex-col gap-2.5">
          <PrimaryButton>{t.common.submit}</PrimaryButton>
          <PrimaryButton disabled>{t.common.submit}</PrimaryButton>
          <ApproveButton>{t.common.approve}</ApproveButton>
          <GhostButton>{t.common.review}</GhostButton>
          <DashedButton>+ {t.common.add}</DashedButton>
        </div>
      </ScreenBody>
    </AppShell>
  );
}
