# Aralipatti Pongal Competitions — Specification

**Status:** Draft 4 · 2026-12-22 · all blocking questions answered, see [01-intake.md §5](01-intake.md)
**Event:** 15–16 January 2027 · **24 days away**
**Screens:** [prototype canvas](https://claude.ai/artifact/Byn4SUpWFttK6Y88gyKKKc) — 10 of the 23 Phase 1 screens, drawn to this spec

---

## 1. Scope

A small web app that replaces the notebook for the Aralipatti Pongal competitions.

**In scope (Phase 1 — event day):** invitation home page, competition list, organiser assignment, winner entry,
admin approval, rangoli judging with automatic averaging, public results page, Tamil/English.

**Out of scope this year:** online payment, SMS/WhatsApp notifications, photo galleries,
certificates, multi-village support, native mobile apps, offline mode (signal is available — D14).

## 2. Users and roles

| Role | Login | Can do |
|---|---|---|
| **Public** | None | See approved results, search by name, see participation counts |
| **Organiser** | Yes | See only their own competitions. Enter results, which go to the admin for approval. Add walk-in registrations where registration applies. |
| **Judge team** | Yes | Rangoli only. See the house list, enter one mark out of 100 per house, submit. Cannot see other teams' marks. |
| **Admin** | Yes | Everything: create competitions, set prize places and gifts, assign organisers and judge teams, **approve results**, correct published results, archive the year |

Login is phone number + a 4–6 digit PIN set by the admin. No email, no password reset flow.
Judges and organisers are villagers with a phone, not users of software. Everyone involved has a
smartphone (D18), so there is no shared-device case to design for.

The first admin is Yogesh; he creates every other account from inside the app.

## 3. Domain model

```
Event            id, name, year, start_date, end_date, is_active, archived_json
Category         id, name_ta, name_en, kind (men|women|kids|open), age_min, age_max, gender (boy|girl|mixed)
Competition      id, event_id, category_id, name_ta, name_en, type, rules_ta, rules_en,
                 organiser_id, status (planned|open|running|done),
                 max_prize_places (int, default 3),   -- places recorded and named
                 big_prize_places (int, default 3),   -- of those, how many get the real prize
                 participation_gift (bool), participation_gift_count (int, 0 = one for each),
                 team_format (knockout|league|single_match|none),
                 scheduled_at, venue
                 type ∈ (race | team | judged | registered_individual | chance)
Participant      id, event_id, name, father_name, age, gender, street, house_no, phone (optional)
Team             id, competition_id, name, captain_name, street
TeamMember       team_id, participant_id | plain name
Registration     id, competition_id, participant_id | team_id, registered_at, registered_by
Result           id, competition_id, position (1..max_prize_places),
                 participant_id | team_id | house_id | free_text_name, free_text_father_name,
                 recorded_by, recorded_at,
                 status (draft | pending_approval | published),
                 approved_by, approved_at
House            id, event_id, house_no, owner_name, street,
                 status (not_marked | entered | did_not_enter)      -- rangoli entries
JudgeTeam        id, event_id, name, member_names[]
RangoliScore     id, house_id, judge_team_id, mark (0–100), submitted_at   -- unique(house, team)
GiftRecord       id, competition_id, participant_id | free_text_name, given_at, given_by
AuditLog         id, entity, entity_id, action, before, after, actor_id, reason, at
Setting          key, value
```

Notes:

- **Two numbers decide the prizes** (D9), never a global 1-2-3. `max_prize_places` is how many
  winners are recorded and named; `big_prize_places` is how many of those get the real prize.
  Set 5 and 3 and the result reads: 1st, 2nd and 3rd take the prizes, 4th and 5th are named on
  the public page and marked **motivational**. Set them equal and every place is a prize.
  `big_prize_places` must never exceed `max_prize_places`; the setup screen enforces it.
- The organiser may record **fewer** winners than the places allow — three places set, two
  winners entered, is a valid result. The entry screen starts with one row and an **Add
  winner** button that stops at `max_prize_places`.
- **`participation_gift`** covers D10 and is a different thing: the small gift for everyone who
  took part but did not place at all. Rangoli uses it: every house that makes a kolam gets one,
  and the places get the big prizes on top. `GiftRecord` is optional
  and only used if the admin wants to track what was handed out.
- **`free_text_name` + `free_text_father_name`** are what make winner-only recording work: for a
  running race the organiser types the child's name and father's name straight in, with no
  Participant row needed. These two fields are also exactly what the public page shows (D13).
- Age group is derived from `Participant.age` against `Category.age_min/age_max`.
  **The groups are *under* that age and do not overlap:** Under 5 = ages 1–4, Under 10 = 5–9,
  Under 15 = 10–15. From 16 a youngster enters the adult games (D28), so the groups run end to
  end with no gap and no overlap.
  Age is taken as stated, with no proof checked (D8).
- **`kind = men` and `kind = women`** carry `age_min = 16` (D28): the adult games are for anyone
  aged 16 or over. Under 15 covers ages 10–15, so every age from 1 upward has a category.
- **`kind = open`** is the *open to all* category (D27): `age_min`, `age_max` are null and `gender`
  is `mixed`. The setup screen hides the age and boys/girls selectors for it, and the public page
  shows such a competition without an age line. Pot breaking lives here.
- `Event.archived_json` holds a finished year's full results as a JSON blob (D17); the detail rows
  for that year can then be deleted. Five years are kept.

## 4. Key flows

### 4.1 Winner entry → admin approval (race / team / pot breaking / lucky circle)

1. Organiser opens their phone, sees only their own competitions.
2. Taps the competition → "Enter winners". One row to start, with an **Add winner** button that
   stops at the competition's `max_prize_places`. Fewer winners than the cap is allowed and normal.
3. For a race: type the child's name and father's name. Autocomplete from names already entered
   this event, so a child who runs three races is typed once.
   For a team game: pick from the registered teams.
   For pot breaking: pick from the registered players.
   For lucky circle: type the winner's name. **The app does not run the draw** — it only records.
4. Save → status becomes `pending_approval`. The organiser sees "Sent to admin".
5. **The admin's approval queue** lists everything waiting. The admin checks and approves, and only
   then does it appear on the public page (D12). Approving should be one tap, with an "approve all
   from this competition" option — the admin will have a queue on a busy day.
6. A published result can still be corrected. Correction demands a reason, writes an AuditLog row,
   and the public page marks the result as corrected.

Design rule: a result must be enterable in **under 20 seconds**, one-handed, in sunlight, by someone
who is not comfortable with apps. Big targets, Tamil labels, no scrolling to find the save button.

### 4.2 Rangoli judging

1. Admin creates the house list — house number, owner name, street. Expect **100–150 houses** (Q4).
   A judge can add a house on the spot if one was missed.
2. Admin creates the judge teams — 3 or 4, decided at the event (Q5) — and gives each a login.
3. Each judge team works from a **house list** it can search by house number or street and tap
   into, with marked, not-marked and did-not-enter shown at a glance (D23). Prev/Next is there too,
   but no judge should have to tap through forty houses to reach one they skipped.
4. The team enters a mark out of 100 per house. **The score starts empty** — no value is pre-filled,
   and Save is not available until the judge sets one deliberately. Marks save as they go, so the
   phone can go back in a pocket between houses.
5. A house with no kolam is marked **did not enter** (D22). It is never given 0: a 0 would drag the
   averages and misrepresent a house that simply did not take part. Such houses are excluded from
   every average and counted separately on the result page.
6. When the team has been through every house it presses **finish and submit**. This is deliberate
   and final for that team, and it is what unlocks the averaging.
7. A judge team sees only its own marks. **No team can see another team's marks until every team
   has submitted.** Enforced on the server (row-level security), not just hidden in the UI.
8. The admin screen shows progress only — "Team A: 46 of 52 houses" — never the marks themselves.
9. When the last team submits, the app averages the marks per house, ranks them, and shows the
   ranking to the admin to approve. Once approved, the per-team breakdown becomes visible, so any
   house can be shown exactly how its average was reached.
10. **Ties:** the tie check runs only after every team has submitted, so it cannot leak the
    standings (D26). If a tie affects a place inside `max_prize_places`, the app flags it and the
    judges decide between the tied houses; the admin records their decision (D11). Below the
    places a tie is ignored — everyone outside the places gets the same motivational gift.

This flow removes the sit-down calculation meeting, which is the single biggest time saving in the project.

### 4.3 The public link is the invitation

The home page of the public site is the invitation itself (D25): a poster-style page carrying the
village name, the dates, the programme of competitions, the line that every rangoli entry gets a
gift, and the organising group's name and phone number. Below it sits one large button through to
the winner list.

That means the admin shares **one link**. Relatives outside the village open it before Pongal and
see an invitation; they open the same link during and after the event and see the results. One QR
code on the wall poster does the same job.

### 4.4 Public results

- One page, no login, reached from a QR code on the poster.
- Grouped by category → competition → place.
- Each winner shown as **name and father's name only** (D13). No street, no house number, no photo,
  for children or anyone else.
- **No prize details** — not the amount, not the item (D15). Prizes are announced by the admin at
  prize-giving.
- Places beyond `big_prize_places` are shown with a **motivational** marker, so a 4th place reads as
  recognition rather than a prize (D9).
- **Participation counts are shown** (D16): "42 children took part in the Under 10 boys' running race".
- Search box by name.
- Only `published` results appear. Nothing reaches this page before the admin approves it.
- A corrected result is marked as corrected, with the time of the correction.
- Rangoli shows rank and average; tapping a house shows the per-team marks.
- Past years, up to five, are browsable from the same page.

## 5. Language

- Tamil is the default. English is a toggle in the header, remembered on the device.
- All fixed text comes from a single translation file with `ta` and `en` keys — no hard-coded strings.
- **One language shows at a time** (D20). The toggle switches the whole interface; no label is
  printed in Tamil and English together. Showing both doubles the length of every screen and
  works against the 20-second entry goal.
- Names are stored exactly as typed, in whichever script, and never translated.
- Numerals: Western digits (1, 2, 3) everywhere.

## 6. Connectivity

Signal is available at the ground (D14), so the app is **online-first**. No offline sync layer is
built this year.

One cheap safeguard is still worth having: the entry form keeps its contents in `localStorage`
until the server confirms the save, so a dropped request or an accidentally closed tab does not
lose a result the organiser has already typed. That is a few lines, not an architecture.

## 7. Suggested stack

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js (App Router) + TypeScript | One codebase for the public page and the admin screens; fast to build |
| Styling | Tailwind | Speed; large touch targets are easy to get right |
| Data | Postgres via Supabase | Hosted, free tier is plenty, row-level security gives the judge-isolation rule for free |
| Auth | Supabase auth, phone + PIN | No email needed |
| Hosting | Vercel | Deploy in minutes, free, short URL for the QR code |

Nothing here is load-bearing — the point is boring, hosted, and buildable in 24 days by one person.

## 8. Non-functional requirements

- Public results page loads in under 2 seconds on a 3G phone.
- Works on a 5-year-old Android phone in Chrome. No desktop-only screens.
- Readable outdoors: high contrast, minimum 16px body text, 48px tap targets.
- Every result change is auditable and attributable.
- The event exports to CSV/PDF at the end, so a paper copy can still be filed.

## 9. Phasing

### Phase 1 — must work on 15 January 2027
- [ ] Public invitation home page: dates, programme, organiser contact, button to the winner list
- [ ] Admin: create event, categories, competitions; set places, big prizes, participation gift and organiser per competition
- [ ] Accounts: admin adds admins, organisers and judge teams by phone + PIN
- [ ] Organiser: see my competitions, record winners up to the competition's cap, correct with a reason
- [ ] **Admin approval queue** — nothing public until approved
- [ ] Rangoli: searchable house list, judge-team logins, empty-by-default mark entry, did-not-enter state, server-enforced isolation, finish-and-submit, automatic average, ranking, tie flag after all submit
- [ ] Public results page: name + father's name, participation counts, search, Tamil/English
- [ ] Pre-registration for cricket, volleyball, rope pulling, pot breaking
- [ ] Export to CSV/PDF

### Phase 2 — soon after
- Motivational gift tracking (`GiftRecord`) if the admin wants the handout list
- Schedule screen with timings on the public page
- Photo per winner (needs a separate decision on children's photos)
- Year archive to JSON and the 5-year history browser

### Phase 3 — later
- Certificates for winners
- Sponsor / prize tracking
- Reuse for other village events

## 10. Event-day fallback

The paper notebook stays on the ground this year. If anything fails, the organiser writes on paper
as always and someone types it in afterwards; the public page catches up. Stated here so nobody
treats the app as a single point of failure in year one.

## 11. Build order

24 days. Build in this order, highest value and highest risk first:

1. Data model + accounts (phone + PIN, roles)
2. **Rangoli judging** — hardest, and the biggest time saving
3. Winner entry + admin approval queue
4. Public results page
5. Pre-registration for the team games and pot breaking
6. Export

Dry run with real people in the week before Pongal, using last year's rangoli marks as test data.
