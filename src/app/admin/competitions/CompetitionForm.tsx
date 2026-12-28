"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useLang } from "@/i18n/LanguageProvider";
import { fill } from "@/i18n/fill";
import { AdminShell } from "@/components/AdminShell";
import { Card, Field, PrimaryButton, Stepper } from "@/components/ui";
import type { CategoryRow, CompetitionRow, PersonRow } from "@/lib/db/competitions";
import { deleteCompetition, saveCompetition } from "./actions";

type Kind = "kids" | "men" | "women" | "open";

export function CompetitionForm({
  competition,
  categories,
  organisers,
  attached = { teams: 0, players: 0, winners: 0, marks: 0 },
}: {
  competition: CompetitionRow | null;
  categories: CategoryRow[];
  organisers: PersonRow[];
  /** What would go with this competition if it were removed. (D103) */
  attached?: { teams: number; players: number; winners: number; marks: number };
}) {
  const { t, lang } = useLang();
  const router = useRouter();
  const [removing, setRemoving] = useState(false);

  const current = competition ? categories.find((c) => c.id === competition.category_id) : null;

  const [kind, setKind] = useState<Kind>(current?.kind ?? "kids");
  const [ageMin, setAgeMin] = useState<number | null>(current?.age_min ?? 1);
  const [gender, setGender] = useState<"boy" | "girl">(current?.gender === "girl" ? "girl" : "boy");

  const [nameTa, setNameTa] = useState(competition?.name_ta ?? "");
  const [nameEn, setNameEn] = useState(competition?.name_en ?? "");
  const [type, setType] = useState(competition?.type ?? "race");
  const [places, setPlaces] = useState(competition?.max_prize_places ?? 3);
  /**
   * What the judges mark out of. Only a judged competition has one.
   * It cannot be moved once a single mark exists - a 90 given out of a
   * hundred is nonsense the moment the scale says ten, and no screen
   * could tell afterwards - so the database refuses and says why. (D106)
   */
  const [outOf, setOutOf] = useState(competition?.mark_out_of ?? 100);
  const [big, setBig] = useState(competition?.big_prize_places ?? 3);
  const [gift, setGift] = useState(competition?.participation_gift ?? true);
  const [giftCount, setGiftCount] = useState(competition?.participation_gift_count ?? 0);
  const [teamFormat, setTeamFormat] = useState(competition?.team_format ?? "none");
  const [organiserId, setOrganiserId] = useState(competition?.organiser_id ?? "");
  const [venue, setVenue] = useState(competition?.venue ?? "");

  // The time shown on the public programme. Stored as an instant, typed
  // as the village sees it: a datetime-local box takes "2027-01-15T07:00"
  // and that is 7am in Aralipatti, so the offset is pinned to IST rather
  // than to whatever the admin's phone thinks it is. (D71)
  const [when, setWhen] = useState(
    competition?.scheduled_at
      ? new Date(competition.scheduled_at)
          .toLocaleString("sv-SE", { timeZone: "Asia/Kolkata" })
          .replace(" ", "T").slice(0, 16)
      : "",
  );

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // The age groups actually in the database, so a fourth one added later
  // appears here without a code change.
  const ageGroups = useMemo(
    () =>
      Array.from(
        new Map(
          categories
            .filter((c) => c.kind === "kids" && c.age_min != null)
            .map((c) => [c.age_min, { min: c.age_min!, max: c.age_max! }]),
        ).values(),
      ).sort((a, b) => a.min - b.min),
    [categories],
  );

  const categoryId = useMemo(() => {
    if (kind === "kids") {
      return categories.find((c) => c.kind === "kids" && c.age_min === ageMin && c.gender === gender)?.id ?? "";
    }
    return categories.find((c) => c.kind === kind)?.id ?? "";
  }, [categories, kind, ageMin, gender]);

  // Big prizes can never exceed places. Lowering places pulls big down with
  // it, instead of leaving an invalid pair for the database to reject.
  function setPlacesSafely(next: number) {
    setPlaces(next);
    if (big > next) setBig(next);
  }

  const rest = places - big;
  const summary =
    rest === 0
      ? t.admin.summaryAll.replace("{places}", String(places))
      : t.admin.summary
          .replace("{places}", String(places))
          .replace("{big}", String(big))
          .replace("{rest}", String(rest));

  async function onSave() {
    setBusy(true);
    setError(null);
    const result = await saveCompetition({
      id: competition?.id,
      category_id: categoryId,
      name_ta: nameTa,
      name_en: nameEn,
      type,
      max_prize_places: places,
      mark_out_of: outOf,
      big_prize_places: big,
      participation_gift: gift,
      participation_gift_count: giftCount,
      team_format: teamFormat,
      organiser_id: organiserId || null,
      venue,
      scheduled_at: when ? `${when}:00+05:30` : null,
      rules_ta: competition?.rules_ta ?? null,
      rules_en: competition?.rules_en ?? null,
    });
    setBusy(false);

    if ("error" in result) { setError(result.error); return; }
    router.push("/admin/competitions");
    router.refresh();
  }

  const kinds: { key: Kind; label: string }[] = [
    { key: "kids", label: t.categories.kids },
    { key: "men", label: t.categories.men },
    { key: "women", label: t.categories.women },
    { key: "open", label: t.categories.open },
  ];

  const types = [
    { key: "race", label: t.admin.typeRace },
    { key: "team", label: t.admin.typeTeam },
    { key: "judged", label: t.admin.typeJudged },
    { key: "registered_individual", label: t.admin.typeRegistered },
    { key: "chance", label: t.admin.typeChance },
  ];

  return (
    <AdminShell
      title={competition ? t.admin.edit : t.admin.add}
      back="/admin/competitions"
      sub={competition ? (lang === "ta" ? competition.name_ta : competition.name_en) : null}
    >
      <div className="flex flex-col gap-3">
        <Card>
          <Field id="nameTa" label={t.admin.nameTa} value={nameTa} onChange={(e) => setNameTa(e.target.value)} />
          <div className="mt-3">
            <Field id="nameEn" label={t.admin.nameEn} value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
          </div>
        </Card>

        <Card>
          <p className="mb-2 text-[11.5px] font-semibold text-[#4A3B32]">{t.admin.group}</p>
          <div className="grid grid-cols-2 gap-2">
            {kinds.map((k) => (
              <button
                key={k.key}
                type="button"
                onClick={() => setKind(k.key)}
                className={`min-h-tap rounded-field border px-3 py-2 text-[13px] font-semibold ${
                  kind === k.key ? "border-maroon bg-maroon text-cream" : "border-line bg-field text-[#5C4A3E]"
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>

          {kind === "kids" ? (
            <>
              <p className="mb-2 mt-4 text-[11.5px] font-semibold text-[#4A3B32]">{t.admin.ageGroup}</p>
              <div className="flex flex-wrap gap-2">
                {ageGroups.map((g) => (
                  <button
                    key={g.min}
                    type="button"
                    onClick={() => setAgeMin(g.min)}
                    className={`min-h-tap rounded-full border px-3.5 py-2 text-[12.5px] font-semibold ${
                      ageMin === g.min ? "border-maroon bg-maroon text-cream" : "border-line bg-field text-[#5C4A3E]"
                    }`}
                  >
                    {g.min}–{g.max}
                  </button>
                ))}
              </div>

              <p className="mb-2 mt-4 text-[11.5px] font-semibold text-[#4A3B32]">{t.admin.gender}</p>
              <div className="grid grid-cols-2 gap-2">
                {(["boy", "girl"] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGender(g)}
                    className={`min-h-tap rounded-field border px-3 py-2 text-[13px] font-semibold ${
                      gender === g ? "border-maroon bg-maroon text-cream" : "border-line bg-field text-[#5C4A3E]"
                    }`}
                  >
                    {g === "boy" ? t.admin.boys : t.admin.girls}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p className="mt-3 rounded-field bg-tint px-3 py-2.5 text-[11.5px] leading-relaxed text-[#5C4A3E]">
              {kind === "open" ? t.admin.noAgeGroup : t.admin.adultFloor}
            </p>
          )}
        </Card>

        <Card>
          <p className="mb-2 text-[11.5px] font-semibold text-[#4A3B32]">{t.admin.type}</p>
          <div className="flex flex-wrap gap-2">
            {types.map((ty) => (
              <button
                key={ty.key}
                type="button"
                onClick={() => setType(ty.key as CompetitionRow["type"])}
                className={`min-h-tap rounded-full border px-3.5 py-2 text-[12.5px] font-semibold ${
                  type === ty.key ? "border-maroon bg-maroon text-cream" : "border-line bg-field text-[#5C4A3E]"
                }`}
              >
                {ty.label}
              </button>
            ))}
          </div>

          {type === "team" ? (
            <div className="mt-4">
              <p className="mb-2 text-[11.5px] font-semibold text-[#4A3B32]">{t.admin.teamFormat}</p>
              <div className="flex flex-wrap gap-2">
                {[
                  { key: "knockout", label: t.admin.knockout },
                  { key: "league", label: t.admin.league },
                  { key: "single_match", label: t.admin.singleMatch },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setTeamFormat(f.key as CompetitionRow["team_format"])}
                    className={`min-h-tap rounded-full border px-3.5 py-2 text-[12.5px] font-semibold ${
                      teamFormat === f.key ? "border-maroon bg-maroon text-cream" : "border-line bg-field text-[#5C4A3E]"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {type === "judged" ? (
            <div className="mt-4">
              <p className="mb-1 text-[11.5px] font-semibold text-[#4A3B32]">{t.admin.markOutOf}</p>
              <p className="mb-2 text-[11px] leading-relaxed text-muted">{t.admin.markOutOfSub}</p>
              <div className="flex flex-wrap gap-2">
                {[10, 50, 100].map((n) => (
                  <button
                    key={n}
                    type="button"
                    disabled={attached.marks > 0}
                    onClick={() => setOutOf(n)}
                    aria-pressed={outOf === n}
                    className={`min-h-tap rounded-full border px-4 py-2 font-latin text-[14px] font-bold disabled:opacity-45 ${
                      outOf === n ? "border-maroon bg-maroon text-cream" : "border-line bg-field text-[#5C4A3E]"
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              {attached.marks > 0 ? (
                <p className="mt-2 text-[11px] font-semibold leading-relaxed text-[#8A5A10]">
                  {fill(t.admin.markOutOfLocked, { n: attached.marks, scale: outOf })}
                </p>
              ) : null}
            </div>
          ) : null}
        </Card>

        <Card>
          <div className="flex items-center justify-between gap-3">
            <p className="text-[12.5px] font-semibold text-[#4A3B32]">{t.admin.places}</p>
            {/* A box to type in, for every kind of competition.
                Rangoli gives prizes to the top fifty of a hundred-odd
                houses, and the number of lucky-circle prizes is settled
                on the morning - fifteen, seventeen, twenty. Fifty taps
                on a plus button is not a control, and a stepper that
                stops at ten is a wall. (D57, D95) */}
            <input
              aria-label={t.admin.places}
              inputMode="numeric"
              value={String(places)}
              onChange={(e) => {
                const n = Number(e.target.value.replace(/\D/g, "").slice(0, 3));
                setPlacesSafely(Math.min(200, Math.max(1, n || 1)));
              }}
              className="min-h-tap w-[84px] rounded-field border border-field-line bg-field px-3 text-center text-[15px] font-bold tabular-nums text-ink focus:border-maroon focus:outline-none"
            />
          </div>

          {/* The counts actually used, one tap away. */}
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[3, 5, 10, 15, 20, 50].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setPlacesSafely(n)}
                aria-pressed={places === n}
                className={`min-h-[36px] rounded-full border px-3 font-latin text-[13px] font-bold ${
                  places === n
                    ? "border-maroon bg-maroon text-[#FFF3DF]"
                    : "border-field-line bg-field text-[#5C4A3E]"
                }`}
              >
                {n}
              </button>
            ))}
          </div>

          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="text-[12.5px] font-semibold text-[#4A3B32]">{t.admin.bigPrizes}</p>
            {places > 10 ? (
              <input
                aria-label={t.admin.bigPrizes}
                inputMode="numeric"
                value={String(big)}
                onChange={(e) => {
                  const n = Number(e.target.value.replace(/\D/g, "").slice(0, 3));
                  setBig(Math.min(places, Math.max(0, n || 0)));
                }}
                className="min-h-tap w-[84px] rounded-field border border-field-line bg-field px-3 text-center text-[15px] font-bold tabular-nums text-ink focus:border-maroon focus:outline-none"
              />
            ) : (
              <Stepper value={big} onChange={setBig} min={0} max={places} />
            )}
          </div>
          <p className="mt-3 rounded-field bg-tint px-3 py-2.5 text-[12px] font-semibold text-[#5C4A3E]">
            {summary}
          </p>
        </Card>

        <Card>
          <label className="flex items-center justify-between gap-3">
            <span className="text-[12.5px] font-semibold text-[#4A3B32]">{t.admin.gift}</span>
            <input
              type="checkbox"
              checked={gift}
              onChange={(e) => setGift(e.target.checked)}
              className="h-6 w-6 accent-[#8E2420]"
            />
          </label>
          <p className="mt-1 text-[11px] text-muted">{t.admin.giftOn}</p>

          {gift ? (
            <div className="mt-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[12.5px] font-semibold text-[#4A3B32]">{t.admin.giftCount}</p>
                <Stepper value={giftCount} onChange={setGiftCount} min={0} max={200} />
              </div>
              <p className="mt-1.5 text-[11px] text-muted">{t.admin.giftAll}</p>
            </div>
          ) : null}
        </Card>

        <Card>
          <label htmlFor="organiser" className="mb-1.5 block text-[11.5px] font-semibold text-[#4A3B32]">
            {t.admin.organiser}
          </label>
          <select
            id="organiser"
            value={organiserId}
            onChange={(e) => setOrganiserId(e.target.value)}
            className="min-h-tap w-full rounded-field border border-field-line bg-field px-3 py-2.5 text-[14.5px] text-ink"
          >
            <option value="">{t.admin.noOrganiser}</option>
            {organisers.map((p) => (
              <option key={p.id} value={p.id}>{p.full_name}</option>
            ))}
          </select>

          <div className="mt-3">
            <Field id="venue" label={t.admin.venue} value={venue ?? ""} onChange={(e) => setVenue(e.target.value)} />
            <div className="mt-3">
              <Field
                id="when"
                type="datetime-local"
                label={t.admin.when}
                hint={t.admin.whenHint}
                value={when}
                onChange={(e) => setWhen(e.target.value)}
              />
            </div>
          </div>
        </Card>

        {error ? (
          <p role="alert" className="rounded-field border border-[#E7C9BE] bg-[#FDF2EE] px-3 py-2.5 text-[12px] text-[#8E2420]">
            {error}
          </p>
        ) : null}

        <PrimaryButton onClick={onSave} busy={busy} disabled={busy || !categoryId || !nameTa.trim() || !nameEn.trim()}>
          {busy ? t.admin.saving : t.admin.save}
        </PrimaryButton>

        {/* Only once the competition exists — there is nothing to register
            against until it has an id. */}
        {competition && (type === "team" || type === "registered_individual") ? (
          <Link
            href={`/register/${competition.id}`}
            className="flex h-12 items-center justify-center rounded-btn border border-field-line bg-white text-[13.5px] font-semibold text-ink"
          >
            {t.reg.title} →
          </Link>
        ) : null}

        {/* The way out of a competition added by mistake. Without it the
            only thing left to try is moving it to another group, which
            walks into whatever is already there under the same name. The
            database refuses to remove one that has results, and says so.
            Asked by name first: this list is twenty-two long and the rows
            all look alike. */}
        {competition ? (
          attached.winners > 0 ? (
            /* Nothing to press. The winners cascade if the competition
               goes, and only a published one is refused by the database -
               an organiser's work waiting for approval would have gone
               without a word. Say so instead of offering a button that
               fails. (D103) */
            <p className="rounded-field border border-field-line bg-[#FBF6EC] px-3 py-2.5 text-[11.5px] leading-relaxed text-muted">
              {fill(t.admin.removeBlocked, { n: attached.winners })}
            </p>
          ) : removing ? (
            <Card tone="warm">
              <p className="text-[13px] font-bold text-ink">
                {fill(t.admin.removeCompAsk, {
                  name: lang === "ta" ? competition.name_ta : competition.name_en,
                })}
              </p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-[#5C4A3E]">
                {attached.teams + attached.players > 0
                  ? fill(t.admin.removeCompAlso, {
                      teams: attached.teams,
                      players: attached.players,
                    })
                  : t.admin.removeCompWhat}
              </p>
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    setBusy(true);
                    const r = await deleteCompetition(competition.id);
                    setBusy(false);
                    if (r && "error" in r) {
                      setError(r.error);
                      setRemoving(false);
                    }
                  }}
                  disabled={busy}
                  className="min-h-tap flex-1 rounded-btn bg-maroon px-3 text-[13px] font-bold text-white disabled:opacity-60"
                >
                  {t.admin.removeCompDo}
                </button>
                <button
                  type="button"
                  onClick={() => setRemoving(false)}
                  className="min-h-tap flex-1 rounded-btn border border-field-line bg-white px-3 text-[13px] font-semibold text-ink"
                >
                  {t.admin.keepIt}
                </button>
              </div>
            </Card>
          ) : (
            <button
              type="button"
              onClick={() => setRemoving(true)}
              className="flex h-12 items-center justify-center rounded-btn border border-field-line bg-white text-[13px] font-semibold text-muted"
            >
              {t.admin.removeComp}
            </button>
          )
        ) : null}

        <p className="pb-4 text-center text-[11px] text-muted">
          {lang === "ta" ? "மாற்றங்கள் பதிவு செய்யப்படும்." : "Changes are recorded in the audit log."}
        </p>
      </div>
    </AdminShell>
  );
}
