# Setup — what Yogesh needs to do

Everything here needs your accounts, so I cannot do it. Fifteen minutes of work.
Written 22 December 2026.

---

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

**Every row must begin with PASS.** The file creates its own test data and rolls it back, so it
leaves nothing behind and can be run as often as you like.

If any row says FAIL, send it to me before we go further. A constraint that does not bite is worse
than no constraint, because everything built on top of it assumes it holds.

## 5. Connect the app

Copy `.env.example` to `.env.local` and fill in from Supabase → Project Settings → API:

```
NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key>
SUPABASE_SERVICE_ROLE_KEY=<service role key>
```

`.env.local` is in `.gitignore`. The service role key bypasses every security rule in batch 1.5 —
it must never reach the browser and must never be committed.

## 6. GitHub and Vercel

**Use your existing GitHub account.** There is no reason for a new one: GitHub gives unlimited
private repositories, and a second account only splits your work in two.

1. Create a repository, e.g. `aralipatti-pongal`, private for now.
2. Push this folder to it.
3. Vercel → **Add New Project** → import that repository → sign in to Vercel *with GitHub*.
4. Add the three environment variables above in Vercel → Settings → Environment Variables.
5. Deploy.

Vercel's free Hobby plan is for non-commercial use, which a village festival page is, so there is
nothing to pay there. Every push to the main branch then deploys automatically.

## 7. Tell me when

Send me:

- that the migration ran clean,
- the PASS/FAIL output of the test file,
- and the project URL.

Then batch 1.2, the seed data, goes in.
