# Build plan — Aralipatti Pongal 2027

**Written:** 2026-12-22 · **Event:** 15–16 January 2027 · **24 days**
**Approach:** build the real application directly. The [prototype screens](https://claude.ai/artifact/Byn4SUpWFttK6Y88gyKKKc)
are the visual reference only — no code is ported from them.
**Spec:** [02-spec.md](02-spec.md) · **Decisions:** [01-intake.md](01-intake.md)

---

## How visual fidelity is kept without copying the prototype

The prototype is a picture. The application gets its own small component kit, built once in Phase 0
from the same tokens, and every screen is assembled from it. That is what makes the screens match
without anyone copying markup.

**Design tokens** (one file, `src/styles/tokens.css`, mirrored into the Tailwind theme):

| Token | Value | Used for |
|---|---|---|
| `--cream` | `#FBF3E6` | page background |
| `--card` | `#FFFFFF` | cards, inputs |
| `--border` | `#EBDCC4` | card and divider lines |
| `--field` | `#FDFAF4` | input background |
| `--maroon` | `#8E2420` | primary action, links, emphasis |
| `--maroon-deep` | `#7E1F1C` | invitation header |
| `--gold` | `#C98A20` | progress, secondary action, dashed borders |
| `--gold-soft` | `#D9A528` | 1st place badge |
| `--ink` | `#2B211C` | body text |
| `--muted` | `#6B584B` | secondary text |
| `--green` | `#2A6B45` | approve, confirmed |
| `--tint` | `#F5E8D2` | chips, quiet panels |
| radius | 11 / 13 / 14px | inputs / buttons / cards |

**Type:** Noto Sans Tamil + Inter, both from Google Fonts. Body 13–14px, screen titles 17–18px,
numbers in scoring 56px. Western digits everywhere.

**Component kit** (`src/components/ui/`), built in Phase 0 and used by every screen afterwards:

`AppShell` · `ScreenHeader` (back, title, language toggle) · `BottomNav` · `Card` ·
`PlaceBadge` (1/2/3 gold-silver-bronze, quiet for motivational places) · `StatusChip` ·
`Stepper` (big ± used for marks, places, gift counts) · `Field` (label + input, 48px tall) ·
`PrimaryButton` / `GhostButton` / `DashedButton` · `ProgressBar` · `EmptyState` · `KolamRule`
(the ornamental divider on the invitation).

**Rule for every phase:** a screen is not done until it is checked side by side with its prototype
artboard on a 390px-wide viewport.

---

## Phases

Hours are focused working hours, at **8 hours a day from 23 December**. The dates below pack
them tightly; assume one or two days of slip and the build still finishes around **2–3 January**,
leaving close to two weeks before the event.

### Phase 0 — Foundations · 4h · 23 Dec, morning

Next.js (App Router) + TypeScript + Tailwind. Supabase project created. Fonts loaded. Tokens and
the component kit above. One Tamil/English dictionary (`src/i18n/ta.ts`, `en.ts`) with the toggle
switching the whole interface and remembering the choice. Deployed to Vercel on day one, so there
is never a "it works on my machine" surprise in January.

**Done means:** a deployed URL showing an empty shell in Tamil, toggling to English, in the right
colours and fonts, on a phone.

#### Status — done 22 Dec, except deployment

Built and verified locally:

- Next.js 15 + TypeScript + Tailwind, scaffolded alongside `docs/`. `npm run build` passes.
- Noto Sans Tamil and Inter self-hosted through `next/font` — 21 font faces served from our own
  origin, so there is no call out to Google on the day.
- Tokens in `tailwind.config.ts`, taken from the prototype. Components use token names, never hex.
- `src/i18n/` — one dictionary per language, and **`en` is typed against `ta`**, so a translation
  someone forgets fails the build. Proved by deleting a key and watching `tsc` reject it.
- Component kit in `src/components/ui/`: AppShell, ScreenHeader, LanguageToggle, Card, PlaceBadge,
  StatusChip, Stepper, Field, four buttons, ProgressBar, BottomNav, KolamRule.
- `/` renders the invitation header in Tamil; `/kit` shows every component for checking against
  its artboard.

**Outstanding, because it needs your accounts:**

1. Create the Supabase project (region: Mumbai / ap-south-1 — closest to Sivagangai). Copy the URL
   and anon key into `.env.local`, from `.env.example`.
2. Create the Vercel project from this folder and deploy, so there is a live URL from day one.

Until those two are done, Phase 0's "deployed URL" test is not met and Batch 1.1 cannot be applied
to a real database.

### Phase 1 — Data and access · 8h · 23 Dec afternoon – 24 Dec

Schema from [02-spec.md §3](02-spec.md): events, categories, competitions, participants, teams,
registrations, results, houses, judge_teams, rangoli_scores, gift_records, audit_log, settings.
Row-level security written **with** the tables, not after. Phone + PIN sign-in, roles, route guards.
Seed script: the 2027 event, the four categories — Kids (Under 5 = 1–4, Under 10 = 5–9,
Under 15 = 10–15, boys and girls separate), Men and Women (age 16 and over), and
**Open to all** — and about 18 competitions.

**Done means:** you can sign in as admin, organiser and judge on three phones and each lands on a
different home screen. A judge calling the scores API for another team's marks gets nothing back —
test this deliberately, from the browser console, not just through the UI.

**Risk:** this is where RLS policies silently return empty rows. Budget for it; do not move on with
a policy you have not tried to break.

#### Batch plan

Six batches. Each ends with its own check, and a batch is not finished until its check passes —
because every one of these is load-bearing for something later, and a quiet failure here surfaces
as a mystery in Phase 4.

**1.1 · Schema · 2h** — one migration, `001_init.sql`: every table from [02-spec.md §3](02-spec.md),
with the constraints written in rather than assumed.

- `big_prize_places <= max_prize_places`
- `rangoli_scores.mark between 0 and 100`
- unique `(house_id, judge_team_id)` — one mark per team per house
- unique `(competition_id, position)` — no two 2nd places
- a result must have exactly one of `participant_id`, `team_id`, `house_id`, `free_text_name`
- `houses.status` in `not_marked | entered | did_not_enter`

*Check:* the migration applies to an empty database in one go, and each constraint above is proved
by trying to insert a row that breaks it and watching it fail.

**1.2 · Reference data and seed · 1h** — **done 22 Dec.** Three files:

- `supabase/seed/001_event.sql` — the 2027 event; **9 categories** (Under 5 = 1–4, Under 10 = 5–9,
  Under 15 = 10–15, boys and girls separate; Men and Women from 16; Open to all); **22 competitions**
  with their places, big prizes and gift settings; 4 judge teams; 5 settings rows.
- `supabase/seed/002_test_houses.sql` — throwaway houses numbered `T001` upwards, for rehearsal
  only. Deleted with one line before the real street list is typed in.
- `supabase/tests/002_seed_test.sql` — 17 checks on what the seed produced.

Every insert ends `on conflict (id) do nothing`, so re-running the file never overwrites something the
admin has since changed in the app. The migration gained two unique constraints
(`categories_name_unique`, `competitions_name_unique`) so a duplicate cannot be created by hand either.

**Organisers are deliberately not assigned here.** A `profiles` row needs a matching `auth.users`
account, and accounts arrive in batch 1.3. The admin assigns an organiser per competition from the
setup screen in Phase 2.

*Check:* run `001_event.sql` twice, then `002_seed_test.sql` — all 17 rows say PASS, and the counts are
still 9 / 22 / 4 rather than doubled.

**1.3 · Sign-in · 1.5h** — **done 22 Dec.** Phone number plus **6-digit PIN**. Supabase Auth holds
the PIN, bcrypt-hashed in `auth.users`; no table of ours ever sees the digits. Sign-in goes through
`/api/auth/sign-in` on the server rather than straight from the browser, because a lockout the page
can skip is not a lockout. Five wrong PINs lock the account for 15 minutes; a correct one clears the
count. Middleware refreshes the session on every request, so a token cannot expire halfway through a
house list. `npm run user:create` makes the first admin, since the app refuses to create accounts
without an admin already signed in.

Six digits, not four: Supabase enforces a six-character minimum on passwords.

*Check:* `supabase/tests/003_auth_test.sql` — 10 rows, all PASS. Then by hand: wrong PIN refused with
the same message as an unknown number; five wrong PINs lock the account; `select encrypted_password
from auth.users` shows a `$2a$` hash, not the digits; close the browser, reopen it, still signed in.

**1.4 · Roles and route guards · 1h** — **done 22 Dec.** Role travels in the signed token, written
into `app_metadata` where only the service role can reach it. Middleware keeps each role inside its
own area and sends anyone who wanders to their own home rather than to an error page — on the day a
confused organiser needs their screen, not a 403. Each role page checks again itself, so the guard
does not depend on the middleware matcher staying correct.

API routes are **not** covered by the middleware, deliberately: they call `requireRole()` as their
first line. Middleware that looks like security but is skipped by a direct `fetch` is worse than
none, because it gets trusted.

The `?next=` parameter is only followed when it points inside the role's own area. An open redirect
on a sign-in page is a gift to anyone sending villagers a link.

*Check (run 22 Dec against the live database, with throwaway organiser and judge accounts since
deleted):*

| | organiser | judge | signed out | admin |
|---|---|---|---|---|
| `/admin` | → `/organiser` | → `/judge` | → `/login?next=/admin` | 200 |
| `/organiser` | 200 | → `/judge` | → `/login` | → `/admin` |
| `/judge` | → `/organiser` | 200 | → `/login` | → `/admin` |
| `/api/admin/people` **called directly** | **403** | **403** | **401** | 200 |

The last row is the one that matters: nothing in the interface protects that route.

**1.5 · Row-level security · 2h** — **done 22 Dec.** 42 policies. Who you are is read from your
`profiles` row, not from your token: a token says what was true at sign-in, the row says what is
true now, so switching someone off takes effect at once.

Privacy is enforced with **column grants**, not by trusting a page to ask for the right columns. The
public may read a winner's name and father's name (D13) and nothing else — not age, street, house
number or phone. Asking for a forbidden column is refused outright rather than quietly returning
nothing, so a mistake in a future screen fails loudly.

Two things found while testing, both fixed:

- A policy body runs with the **caller's** privileges. The public policy on marks joined `houses`,
  which the public may read two columns of, so it errored instead of filtering. Both such policies
  now do their joining inside `SECURITY DEFINER` helpers.
- A write blocked by a policy does not raise an error — the rows simply fall outside it and nothing
  changes. The first version of the test read "no error" as "allowed" and reported failures that
  were not real. It now counts rows changed, and then re-reads the data as the owner to prove the
  refusal left it alone.

*Check:* `supabase/tests/004_rls_test.sql` — **21 PASS**. Then the gate test over HTTP, with real
tokens, run 22 Dec against the live database with throwaway judge accounts since deleted:

| asked | answer |
|---|---|
| judge A requests every mark | only their own, 1 row |
| judge A requests team B's marks **by id** | 0 rows |
| the admin requests marks before all teams submit | **0 rows** |
| signed out, requests marks | 0 rows |
| signed out, asks for a child's age or a house's street | refused |
| signed out, asks for an unapproved result | 0 rows |
| signed out, asks for the competition list | 22 rows |

The third row is the one worth pausing on: the admin cannot read marks early either. An organiser
standing beside a judge must not be able to say what another team gave a house.


**1.6 · Audit log · 0.5h** — **done 22 Dec.** A database trigger, not application code, so a
correction made outside the app — from the SQL editor, a script, or a screen somebody writes in a
hurry next year — is recorded just the same. Logging in a route handler would only ever cover that
route handler.

Three rules the database now enforces, not the form:

- **A published result cannot be changed without a reason.** Blank or whitespace is not a reason.
- **A published result cannot be deleted at all.** Corrections are made in the open, as updates.
- **The audit log is append-only for everybody, the owner included** — which matters, because the
  owner is who a script connects as.

Each entry keeps the row before and after, who did it and when. Competitions, profiles and judge
teams are logged too: changing who runs a competition, or someone's role, matters as much as
changing a winner.

Profile *updates* are filtered on purpose. Every wrong PIN writes to `profiles`, and logging those
would bury the real entries under sign-in noise; a lockout is already visible in
`profiles.locked_until`. While fixing that, `auth_record_success` stopped writing on every
successful sign-in when there was nothing to clear.

*Check:* `supabase/tests/005_audit_test.sql` — **13 PASS**, including that a published result
refuses to change without a reason, refuses a blank one, cannot be deleted, and that the log itself
cannot be edited or deleted.


#### Gate out of Phase 1

All six checks pass, on the deployed Vercel URL and not only on your machine. Nothing in Phases 2–4
is worth starting until the Team A / Team B test comes back empty, because every screen after this
assumes the database is telling the truth about who may see what.

### Phase 2 — Admin setup screens · 6h · 25 Dec — **done 22 Dec**

Four screens, all admin-only and all checked twice: the middleware keeps the wrong role out, and
each page checks again itself.

- **Dashboard** — counts taken from the database, including how many competitions still have no
  organiser. No number is hardcoded anywhere, the house count least of all: it is whatever has been
  entered.
- **Competitions** — list grouped by category with a filter, and a form carrying group, age group,
  boys/girls, kind, places, big prizes, participation gift, organiser and venue. Lowering places
  pulls big prizes down with it rather than leaving an invalid pair for the database to reject. The
  age groups come from the database, so a fourth one added later appears without a code change.
- **People** — add an organiser, judge or admin; switch an account off; reset a PIN. The PIN is
  shown once, on screen, because after that only a bcrypt hash exists.
- **Houses** — add, edit, remove, search. Adding keeps the street between entries, because this is
  typed in one sitting street by street and reopening the form each time is the difference between
  an hour and an afternoon. A house with marks against it cannot be removed.

**A gap found and closed while testing.** Switching an account off stopped our own sign-in route,
but Supabase Auth knows nothing about `profiles.is_active`, so its token endpoint still issued a
valid token — and the key that endpoint needs is in every browser bundle. Several read policies also
said `using (true)` for any signed-in person, so a switched-off organiser kept access to children's
ages, phone numbers and street addresses. Both halves are fixed: `20261223000500_active.sql` makes
those reads require an active profile, and switching an account off now bans the auth account too.

*Check (run 22 Dec against the live database):* every screen renders as admin, the dashboard shows
22 competitions / 22 unassigned / 1 person / 0 houses; creating an organiser returns a PIN that
works; a duplicate number is refused; a judge with no team is refused; a switched-off account cannot
sign in, cannot get a token, and a token taken before being switched off can no longer read anything
the public cannot; the admin cannot switch themselves off; editing a competition is written to the
audit log; the database still refuses more big prizes than places.


### Phase 3 — Winner entry and approval · 10h · 26–27 Dec — **done 22 Dec**

**Organiser home** shows only their own competitions, each with its state: not started, draft,
waiting for approval, published.

**Enter winners** adds rows up to the competition's cap, with name and father's name. Places are
renumbered when a row is removed, so there is never a hole the database would refuse. Each row is
labelled big prize or motivational gift according to the competition's own two numbers, so the
organiser can see which is which while handing them out. The name box autocompletes from names
already entered this event — not for typing speed, but because the same child entered twice under
two spellings appears twice in the winner list.

**The draft is kept on the phone** until the server confirms. A phone locking, a browser being
killed or signal dropping mid-list loses nothing. It is cleared only once the result is saved.

**The approval queue** approves per competition rather than per row: 1st, 2nd and 3rd of one race
are one decision, and approving them separately invites a list that is half public. The admin can
also send a result back to the organiser without anything becoming public, and correct a published
result — which demands a reason, in the form and again in the database.

*Check:* `supabase/tests/006_results_test.sql` — **12 PASS**, run against the live database and
rolled back, so no winner is left behind:

| | |
|---|---|
| an organiser records a winner for their own competition | allowed |
| ...for a competition that is not theirs | refused |
| an organiser publishes their own result | refused |
| a place beyond the cap | refused |
| the public, before approval | sees nothing |
| the admin approves | allowed |
| the public, after approval | sees the winner |
| the organiser edits a published result | refused |
| the admin edits a published result with no reason | refused |
| ...with a reason | allowed, and the audit log keeps the reason and the old name |

Screens were also checked by role on a running server: an organiser opening `/admin/approvals` is
sent to their own home, and an admin opening `/organiser` is sent to theirs.


### Phase 4 — Rangoli · 12h · 28–29 Dec — **done 22 Dec**

The long pole. House list with search by number or street and marked / not-marked / did-not-enter
states. Scoring screen: empty by default, big ±, quick-set values, **did not enter** as its own
action, save as you go. Finish-and-submit, deliberate and final per team. Averaging on the last
submit, ranking, tie flag **only after everyone has submitted**, admin tie resolution, per-team
breakdown released on approval.

**Done means:** four phones, a seeded house list, marks entered by all four; no team can see another's
marks at any point; the averages match a hand calculation on paper for at least five houses; houses
marked did-not-enter are absent from every average and counted separately.

**This phase carries the most value in the project — it is the sit-down calculation meeting
disappearing. Do not compress it.**

**Built differently from the plan in one way, because of D29:** the house list is not seeded.
Judges build it as they walk, with the mobile number and the name as the two controls (D33), so
the 4–6 hours of typing the list beforehand is now optional rather than required. Admin may still
pre-enter houses, and the screen for it still works.

`supabase/tests/007_rangoli_test.sql` — 22 checks, 0 failures, run against the live database and
rolled back. It proves the average is taken over the teams that marked each house and not over all
four (65.00, not 43.33), that nothing is readable before the last team submits, that a team cannot
change its marks afterwards, and that the tie flag appears only once the standings do.

### Phase 5 — Public pages · 7h · 30 Dec — **done 22 Dec**

Invitation home (dates, programme, gift line, organiser name and phone, button to the winner list).
Results grouped by category and competition, name and father's name only, places beyond the big
prizes marked motivational, participation counts, search by name. Rangoli detail with the per-team
table. Schedule. QR code generated for the public URL.

**Done means:** open the URL on a phone with no account and find any winner by name in under ten
seconds. Print the QR and scan it from paper.

**Built differently from the plan in one way:** the programme is not generated from the competition
table (D37). The admin writes the invitation's lines and can reorder them, with the competition list
as a one-click starting point and as the fallback for an invitation nobody has edited yet. The page
is the village's invitation, not a report of the database.

`supabase/tests/008_public_test.sql` — 16 checks, 0 failures, as the `anon` role, run against the
live database and rolled back. It proves an approved winner is public and one waiting for approval
is not; that a house's door number, street and mobile number are all refused to the public; that
the rangoli averages cannot be reached before the admin approves them; and that a stranger can
neither add, change nor delete a winner, nor rewrite the invitation.

### Phase 6 — Registrations · 6h · 31 Dec — **done 22 Dec**

Teams for cricket, volleyball and rope pulling; players for pot breaking. Registration desk for the
organiser, walk-ins included.

**Done means:** a team registered at the desk is selectable on the winner-entry screen. **It is** —
for a team or pot-breaking competition the winner is chosen from the registered list rather than
retyped, because retyping invites a second spelling of a team already in the app.

**Two things added beyond the plan, both asked for during the build.**

*Stand-ins (D46–D47).* An organiser called away by work can hand their competition to another
organiser without the admin reassigning it, and without losing it themselves. Enforced through the
same `owns_competition` rule as everything else, so registration, squads and winner entry all
followed without a second rule to keep in step.

*A sign-in link on the public pages (D49).* There was no way into the app from the landing page.
The organisers work from phones and reach it through the same link as everyone else.

`supabase/tests/009_registration_test.sql` — 22 checks, and `010_standin_test.sql` — 16 checks. Both
0 failures, run against the live database and rolled back. The whole suite — 10 files, 198 checks —
was re-run afterwards, because the stand-in work changed policies the earlier phases depend on.

### Phase 7 — Export and hardening · 4h · 1 Jan — **done 22 Dec**

CSV and PDF export of the whole event. Audit log view. A manual database backup taken and restored
once, so you know the procedure before you need it.

**Done.** `npm run backup` writes one JSON file; `npm run restore -- <file>` rehearses the restore
inside a transaction and rolls it back, and `--confirm` commits (D53). The rehearsal was run against
the live database: **68 of 68 rows restored, then rolled back**, and the database verified unchanged
afterwards. `--prove` clears the tables first, inside the same doomed transaction, because a
rehearsal against a database that still holds the rows proves nothing.

The printable prize list has a tick box beside every name (D51); the CSV carries a byte-order mark,
without which Excel turns every Tamil name into rubbish (D52).

**Navigation was the other half of this phase, and the larger half.** Nobody is ever expected to
remember a path (D50). A judge reaching their house list had no link out of it at all — not to
their account, not even to sign out — and the public winner list could only be reached by typing
`/results`.

`npm run check:routes -- <url>` checks that all 20 screens and endpoints answer a stranger the way
they should. It exists because of what it caught: `requireRole` returns `{ user }` or `{ denied }`
and never null, so `if (!user)` in the CSV route was always false. The guard read correctly and did
nothing.

### Phase 8 — First dry run and fixes · 8h · 2 Jan

A real rehearsal with real people: two organisers, one judge team, ten houses, three races. Last
year's rangoli marks make good test data. Fix what the rehearsal finds — expect the findings to be
about wording and speed, not logic.

**The script is written: [`05-dry-run.md`](05-dry-run.md).** Six parts, about two and a half hours,
to be run on the ground rather than in somebody's front room. It includes the things to break on
purpose, because each of them will happen on 15 January, and it asks for hesitation to be written
down as carefully as failure — hesitation is the finding a crash would have hidden.

`npm run clear` empties the rehearsal data afterwards, rehearsing by default like `restore`, and
keeps the accounts, competitions and audit log.

Print the paper fallback sheets. Confirm every organiser and judge can sign in **on their own
phone**, on the ground, before the day.

### Second dry run · 4h · around 10 Jan

See "The spare twelve days" below.

### Event · 15–16 Jan

Paper notebook on the ground as the backup (§10 of the spec). If anything fails, write on paper and
type it in afterwards; the public page catches up.

---

## Totals

| | |
|---|---|
| Focused hours | **65** |
| At 8 hours a day | **9 working days** |
| Calendar | 23 December – 2 January, with slip to 3 January |
| Spare before the event | **12–13 days** |
| Tokens | 12–25M, weighted towards Phases 1 and 4 |

## The spare twelve days — 3 to 14 January

Finishing on 2 January does not mean the project is over on 2 January. Spend the gap in this order.
The first item is not optional and is not developer work.

### 1. Enter the real data · someone with a laptop, 4–6 hours

Every house in the village has to be typed in: house number, owner name, street. Nobody knows the count until it is done — D21 guesses 100 to 150 — so leave room for more than you expect. So do the real
competitions, the real organisers and the real judge teams. **This is not in the 65 hours** — it is
data entry, and it is the single most common reason a system like this is not ready on the morning.
Start it the moment Phase 2 is done, around 26 December, and do not leave it to the week of Pongal.
Walking the streets to collect house numbers and owner names takes longer than anyone expects.

### 2. A second dry run, on the ground · 4 hours · around 10 January

The first dry run (Phase 8) proves the software. The second proves the **people**: every organiser
and every judge signing in on their own phone, standing where they will stand, with the signal they
will actually have. Anyone who cannot sign in on 10 January can be fixed; on 15 January they cannot.

### 3. Train the organisers · 2 hours

Fifteen minutes each, on their own phone, entering a fake result. The app is for people who do not
use apps; this matters more than any feature.

### 4. Only then, pull work forward from Phase 2 of the roadmap

In this order, and only if the three items above are genuinely finished:

- **The remaining screens** drawn as plain versions during the build — admin approval review, house
  management, rangoli tie resolution, audit log — brought up to the prototype's finish.
- **Participation gift tracking** (`GiftRecord`), so the gift handout has a list rather than a memory.
- **Announcements** on the public page, which the invitation makes natural — "prize-giving at 5pm".
- **Year archive to JSON** and the five-year history browser.

### What not to do with the spare days

Do not add competitions, roles or screens that nobody asked for in December. A feature added on
12 January has had no rehearsal, and the cost of it failing on the day is paid by you, in public,
with the whole village watching. The buffer exists to absorb slip and to rehearse, not to grow the
build.


## If you fall behind

Cut in this order. Everything above the line must work on 15 January.

1. **Phase 7 export** — the data is in the database; export can wait until after Pongal.
2. **Phase 6 registrations** — run cricket, volleyball and pot breaking from paper this year and
   record only the winners, exactly like the races.
3. **Phase 5 schedule screen** — the invitation already carries the programme.
4. **Phase 2 people screen** — create the accounts directly in the database.

— line —

Phases 0, 1, 3 and 4 are the project. Winner entry with approval, and rangoli judging with
automatic averaging, are the two things that make the app worth having on the day.

## Route map

```
/                         invitation (public)
/results                  winner list (public)
/results/[competition]    detail, incl. rangoli per-team marks (public)
/schedule                 programme (public)
/login                    phone + PIN
/o                        organiser home
/o/[competition]/winners  enter winners
/o/[competition]/register registration desk
/j                        judge house list
/j/house/[id]             score a house
/j/submit                 finish and submit
/admin                    approval queue
/admin/competitions       list / create / edit
/admin/people             admins, organisers, judge teams
/admin/rangoli            houses, progress, result, ties
/admin/export             CSV / PDF
/admin/audit              change log
```
