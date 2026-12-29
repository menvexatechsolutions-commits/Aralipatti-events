# Setup — what Yogesh needs to do

Everything here needs your accounts, so I cannot do it. Fifteen minutes of work.
Written 22 December 2026.

---

## Status — 22 December

The project exists (`pbcbogjwupgnpsdoxilm`, Mumbai) and everything below has been **run against it
from the terminal**, not just written:

| Step | Result |
|---|---|
| Schema migration | applied — 15 tables, RLS on every one, 0 policies (correct until batch 1.5) |
| `001_constraints_test.sql` | **17 PASS, 0 FAIL** |
| `001_event.sql`, run twice | applied — second run changed nothing |
| `002_seed_test.sql` | **17 PASS, 0 FAIL** — 9 categories, 22 competitions, 4 judge teams |
| `20261223000200_auth.sql` | applied |
| `003_auth_test.sql` | **10 PASS, 0 FAIL** |
| `20261223000300_rls.sql` | applied — 42 policies |
| `004_rls_test.sql` | **21 PASS, 0 FAIL**, plus the HTTP gate test with real tokens |
| `20261223000400_audit.sql` | applied |
| `005_audit_test.sql` | **13 PASS, 0 FAIL** |
| `20261223000500_active.sql` | applied — a switched-off account can no longer read with a token taken while it was on |
| `20261223000600_houses_by_judges.sql` | applied — judges may add houses, door number optional (D29, D31) |
| `20261223000700_house_phone.sql` | applied — `owner_phone`, unique per event, **revoked from `anon`** (D32) |
| `20261223000800_house_match.sql` | applied — `find_similar_houses`, trigram matching (D33) |
| `20261223000900_rangoli_results.sql` | applied — `rangoli_progress`, `rangoli_standings`, `rangoli_ties` (D26, D30, D36) |
| `20261223001000_no_kolam.sql` | applied — a judge may say "no kolam" before any mark; a mark wins (D34, D35) |
| `006_results_test.sql` | **12 PASS, 0 FAIL** |
| `007_rangoli_test.sql` | **22 PASS, 0 FAIL** — the average is taken over the teams that marked each house, not over all four |
| `20261223001100_public.sql` | applied — the averages, judging progress and house search revoked from the public (D12, D32, D36) |
| `20261223001200_invite_lines.sql` | applied — the invitation's lines and words, the admin's to write (D37) |
| `008_public_test.sql` | **16 PASS, 0 FAIL** — run as `anon`, the role a stranger with the link gets |
| `20261223001300_registration.sql` | applied — registration scoped to the competition's own organiser; one player, one team (D42, D45) |
| `20261223001400_standins.sql` | applied — stand-in organisers, audited (D46–D48) |
| `20261223001500_donations.sql` | applied — the donation book, admin-only until the admin opens it, every change logged (D55) |
| `20261223001600_rangoli_publish.sql` | applied — up to 200 places; the top N go to the approval queue; the gift list is everyone below the cut (D57, D58) |
| `20261223001700_coverage.sql` | applied — a judge sees which teams have been to a house, never their marks (D63, D64) |
| `20261223001800_judge_team_names.sql` | applied — a judge may read the other teams' names, so the tick boxes have something to draw (D66) |
| `20261223001900_judge_teams_admin.sql` | applied — the admin sets how many teams go out; removing one cannot take its marks with it (D67) |
| `20261223002000_rangoli_publish_once.sql` | applied — one press publishes the rangoli result; the approval queue was a second walk for the same person (D69) |
| `20261223002100_invite_all_text.sql` | applied - 12 settings seeded with the wording already on the page, so nothing moved |
| `20261228000100_rangoli_gaps.sql` | applied - D73-D76: a finished team adds nothing, the admin can reopen one, publishing writes the whole ranking, the public loses the marks |
| `20261228000200_result_score.sql` | applied - D77: a published place carries its average; the place cap is a cut line for rangoli, not a ceiling |
| `20261228000300_marks_admin_only.sql` | applied - D78: marks and standings need an admin, not merely a signed-in account |
| `20261228000400_access_requests.sql` | applied - D79: people can ask for an account; nothing is created until the admin approves |
| `20261228000500_withdraw.sql` | applied - D80: a published result, or a whole competition's, can be taken back off the public page |
| `20261228000600_house_edit_delete.sql` | applied - D81-D83: a judge fixes an unmarked house, a delete no longer eats marks, and the unmarked test is asked by a function that can see |
| `20261228000700_tiebreak.sql` | applied - D84: three ways to settle a tie, picked on the morning |
| `20261228000800_request_pin.sql` | applied - D86: the asker chooses their PIN; the request never holds it |
| `20261228000900_standin_reads_results.sql` | applied - D96: a stand-in can read back the results they may record |
| `20261228001000_anyone_can_judge.sql` | applied - D102: a judge team follows who is on it, not what their role says |
| `20261228001100_publish_upto.sql` | applied - D105: publishing stops at the place the admin chooses, or runs the whole list |
| `20261228001200_mark_scale.sql` | applied - D106: marks out of 10, 50 or 100, settled once marking starts |
| `20261229000100_mark_is_final.sql` | applied - D108: a judge cannot change a mark they gave; the admin can, with a reason, and it is written down |
| `20261229000200_owner_name_ta.sql` | applied - D109: a house name in both scripts, and one search that looks at both |
| `20261229000300_no_zero_mark.sql` | applied - D110: one is the lowest mark; nought is refused in the box, the action, the constraint and the correction |
| `20261229000400_admin_can_still_fix.sql` | applied - D111: the admin's correction gets past the submitted-team lock; nobody else does |
| `028_no_zero_mark_test.sql` | passing - nought is refused everywhere, a poor kolam still places and still gets its gift, a bare doorstep does neither, and the admin's correction works after the teams finish (D110, D111) |
| `013_shared_house_list_test.sql` | passing — a house one team adds appears on the other team's list, unmarked, while the marks stay apart (D29, D2) |
| `009_registration_test.sql` | **22 PASS, 0 FAIL** |
| `010_standin_test.sql` | **16 PASS, 0 FAIL** |
| Whole suite re-run | 10 files, **198 checks, 0 FAIL**, after the stand-in work changed shared policies |
| `npm run backup` | run — 68 rows written to one JSON file |
| `npm run restore -- <file> --prove` | run — **68 of 68 rows restored inside a transaction, then rolled back**; database verified unchanged afterwards |
| `npm run check:routes -- <url>` | **20 of 20 routes behave** — every admin screen redirects a stranger, every admin endpoint answers 401 |
| Deployed | https://aralipatti-events.vercel.app — health check reaches the database |
| Admin account | created — Yogeshwaran, role admin. Phone numbers are kept out of these files: the repository is public and they are personal data |
| PIN storage | `$2a$10$…`, 60 characters, with the digits nowhere in it |
| Sign-in | tested end to end. Four wrong PINs refused, the fifth locked the account for 15 minutes, the correct PIN was refused while locked and accepted once cleared |
| Session | the auth cookie is set, `/account` shows the admin, and after sign-out it redirects to `/login` |
| Public sign-up | **still open**, verified 23 Dec: a probe account was created through the public endpoint and then deleted. Worth switching off in the dashboard to keep `auth.users` clean, but nothing rests on it — an account with no `profiles` row can read nothing and write nothing, held by `014_stranger_account_test.sql` (D65) |

## 1. The Supabase free-tier question

You already have two free projects running. **A third free project is not available by making a new
organisation** — the two-project allowance is counted across every organisation where you are Owner
or Administrator, not per organisation. Older blog posts and comparison articles still say
per-organisation; that is out of date.

A second Supabase account under another email would technically give you two more projects, but it
breaks Supabase's terms on multiple accounts, and it would put the village's event data in an
account that can be closed without warning. Not worth it for ₹0.

Four honest options:

| Option | Cost | Notes |
|---|---|---|
| **Pause one of your two projects** | Free | Paused projects do not count against the allowance. Best if one of the two is dormant. Pausing keeps the data; you can restore it later. |
| **Upgrade one organisation to Pro** | about $25/month | Removes the limit and, more importantly, stops the project pausing. See the warning below. |
| **Reuse an existing project** | Free | Put Pongal in its own schema inside a project you already have. Works, but mixes two unrelated systems in one database and one set of backups. |
| **Use a different database host** | Free | Neon and others allow more free projects. But we lose Supabase Auth, and the judge-isolation rules would move from database policies into application code. In a nine-day build, that is a real cost. |

**Recommended:** pause a dormant project if you have one. If both are live, take Pro for January
only and downgrade afterwards — the reason is the next section, not the project count.

### The warning that matters more than the project count

**A free Supabase project pauses after one week of inactivity.** If that happens, the database stops
answering and the public winner list goes down with it.

The whole point of this app is that anybody can open the link at any time and see who won. A page
that works during Pongal week and is dead by February does not deliver that, and the five-year
history in D17 is worth nothing if the database sleeps between events.

So decide now, not in February:

- **Pro for the event month**, then accept the pause afterwards and restore the project by hand when
  someone wants to look; or
- **Pro ongoing** (about ₹2,000 a month) if the village wants the results page to stay up; or
- **export to CSV/PDF after the event** (Phase 7) and treat those files as the permanent record,
  with the live site as a seasonal thing.

Any of the three is fine. Choosing none of them is the one that hurts.

### Keeping the project awake with a daily ping

A scheduler that calls the site once a day keeps the project counted as active, so it never pauses.
**It only works if the request actually reaches the database.** Pointing a pinger at the results
page does not: that page is served from Vercel's cache, Supabase never hears about it, and the
project sleeps while your monitor shows green.

So ping **`/api/health`**, which is built for exactly this. It runs a real query and returns
`{"ok":true,"database":"reachable"}`, or 503 if the database cannot be reached — which also makes it
a genuine alarm, not just a keep-alive.

| Scheduler | Cost | Notes |
|---|---|---|
| **Vercel Cron** — already set up | Free | `vercel.json` in this repo calls `/api/health` daily at 03:00 UTC. Nothing to sign up for, nothing to remember. Hobby allows one run a day, which is all we need. |
| **cron-job.org** | Free | Paste the URL, set daily. Independent of Vercel, so it still fires if a deploy breaks. |
| **UptimeRobot** | Free | Checks every 5 minutes and emails you when the site is down. Worth adding for the week of the event whatever else you use — knowing the site is down at 9am on 15 January is worth more than the keep-alive. |
| **GitHub Actions** | Free | Works, but GitHub disables scheduled workflows after 60 days without repository activity — so the pinger falls asleep in the quiet months, which is exactly when it is needed. Not this one. |

Vercel Cron is already configured, so if you deploy to Vercel this is done. Add UptimeRobot for the
event week and you have both the keep-alive and a real alarm.

## 2. Create the project

1. Supabase dashboard → **New project**.
2. Name `aralipatti-pongal`.
3. Region **South Asia (Mumbai) `ap-south-1`** — the closest to Sivagangai, so every query on the
   ground is a short trip.
4. Set a strong database password and **save it in your password manager**. It is not recoverable,
   and Phase 7's backup procedure needs it.

## 3. Apply the schema

Dashboard → **SQL Editor** → paste the whole of
[`supabase/migrations/20261223000100_init.sql`](../supabase/migrations/20261223000100_init.sql) →
Run. It should finish with no errors.

Or, if you prefer the CLI:

```
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```

## 4. Prove the schema actually enforces the rules

SQL Editor → paste the whole of
[`supabase/tests/001_constraints_test.sql`](../supabase/tests/001_constraints_test.sql) → Run.

**All 17 rows must begin with PASS.** The file creates its own test data and rolls it back, so it
leaves nothing behind and can be run as often as you like.

If any row says FAIL, send it to me before we go further. A constraint that does not bite is worse
than no constraint, because everything built on top of it assumes it holds.

## 5. Load the competitions

SQL Editor → paste [`supabase/seed/001_event.sql`](../supabase/seed/001_event.sql) → Run.

This creates the 2027 event, the 9 categories, **22 competitions**, the 4 judge teams and the
settings rows. It does not touch houses or participants, and it assigns no organisers — those need
sign-in accounts, which come in batch 1.3.

**Run it a second time.** Nothing should change and nothing should error. Every insert ends
`on conflict (id) do nothing`, so once the app is live and you have edited a competition, re-running
this file can never overwrite your edit.

Then SQL Editor → [`supabase/tests/002_seed_test.sql`](../supabase/tests/002_seed_test.sql) → Run.
**All 17 rows must say PASS**, and the counts must still read 9 categories / 22 competitions /
4 judge teams — not doubled.

### Rehearsal houses, optional

[`supabase/seed/002_test_houses.sql`](../supabase/seed/002_test_houses.sql) adds a set of fake houses
numbered from `T001` so rangoli judging can be tried before the real street list exists. They are
deliberately numbered with a T so they can never be mistaken for a real house. Remove them with:

```sql
delete from houses where house_no like 'T%';
```

**Do that before the real house list is typed in**, or the judge list will show both.

## 5b. Sign-in

SQL Editor → [`supabase/migrations/20261223000200_auth.sql`](../supabase/migrations/20261223000200_auth.sql)
→ Run. Then [`supabase/tests/003_auth_test.sql`](../supabase/tests/003_auth_test.sql) → **10 rows,
all PASS.**

### Turn off sign-ups — **still to do, 22 Dec**

Authentication → Sign In / Providers → **Allow new users to sign up: off**.

This was tested on 22 Dec against the live project and it is **currently on**: a POST to
`/auth/v1/signup` with the public anon key created an account. The probe account was deleted
straight away and the project holds no accounts, but the door is open until this toggle is off, and
the repository is public, so the address and the key are readable by anyone.

Two things limit the damage meanwhile, and neither is a reason to leave it:

- A stranger cannot sign up as `9876543210@aralipatti.local`. Supabase's public sign-up path rejects
  `.local` as an invalid address — only the admin API accepts it, which is how every real account
  here is made. So a stranger cannot collide with a villager's phone number.
- An account with no `profiles` row has no role, and `/api/auth/sign-in` signs it straight back out.

So the realistic outcome today is junk rows in `auth.users`, not access. Switch it off anyway.

While you are there, confirm **Email** is the enabled provider — phone numbers are stored as
`9876543210@aralipatti.local`, which is a real email address as far as Supabase is concerned and a
domain that can never exist, so nothing can ever be delivered to it.

### Make yourself the first admin

After step 6 fills in `.env.local`, on your own machine:

```
npm run user:create -- --phone 9876543210 --name "Yogesh" --role admin
```

It prints a 6-digit PIN. **That is the only time it is shown** — the database keeps a bcrypt hash,
so a lost PIN is reset, never recovered.

Then `npm run dev`, open `http://localhost:3000/login`, and sign in. Type the PIN wrong five times
first: the sixth attempt should say the account is locked for 15 minutes.

## 6. Connect the app

Copy `.env.example` to `.env.local` and fill in from Supabase → Project Settings → API:

```
NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key>
SUPABASE_SERVICE_ROLE_KEY=<service role key>
```

`.env.local` is in `.gitignore`. The service role key bypasses every security rule in batch 1.5 —
it must never reach the browser and must never be committed. The repository is **public**, so this
is not a theoretical rule: a service role key pushed to a public repo is a full database takeover,
and scanners find them within minutes.

## 7. Vercel

GitHub is done — the code is at
[menvexatechsolutions-commits/Aralipatti-events](https://github.com/menvexatechsolutions-commits/Aralipatti-events).

1. Vercel → **Add New Project** → sign in *with GitHub*, as the same new account.
2. Import `Aralipatti-events`.
3. Add the three environment variables above under Settings → Environment Variables.
4. Deploy.

Vercel's free Hobby plan is for non-commercial use, which a village festival page is, so there is
nothing to pay there. Every push to `main` then deploys automatically, and the daily keep-alive cron
in `vercel.json` starts running.

## 8. Tell me when

Send me:

- that the migration ran clean,
- the PASS/FAIL output of **both** test files,
- and the project URL.

Then batch 1.3, sign-in, goes in.
