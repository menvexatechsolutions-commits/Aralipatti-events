# Why the function region is not in `vercel.json`

The database is in Mumbai. By default Vercel runs the functions in
Washington DC, so every query a page makes crosses the Pacific and comes
back — several per screen, a quarter of a second each, for a phone
standing in Aralipatti.

The obvious fix is `"regions": ["bom1"]` in `vercel.json`. **That broke
the build.** `vercel.json` is validated against a strict schema and
rejects anything it does not recognise — including the `"//"` key used
for a comment — and the whole deployment fails. Two deployments errored
before anyone noticed, which meant the live site quietly stayed on an
older commit.

So the region is set in the dashboard instead:

**Project → Settings → Functions → Function Region**

- Tick **Mumbai, India (South) — ap-south-1 — bom1**
- **Untick Washington, D.C. (iad1)** — Hobby allows one region, and
  until the second one is cleared the Save button stays grey
- Save, then **Deployments → newest → ⋯ → Redeploy**. Saving alone
  changes nothing; the note on the settings page says so.

## How to check it worked

```
curl -s -D - -o /dev/null https://aralipatti-events.vercel.app/api/health | grep -i x-vercel-id
```

- `bom1::iad1::…` — the request arrives in Mumbai but the function runs
  in Washington. Not done yet.
- `bom1::bom1::…` — function and database in the same city. Done.

## Keep `vercel.json` boring

Only `crons` lives there. If anything else ever needs to go in, check the
deployment afterwards — a failed deploy does not take the site down, it
just leaves it on the last one that worked, which is much easier to miss.
