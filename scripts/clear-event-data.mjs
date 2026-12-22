/**
 * Clears what a rehearsal recorded, so the event starts from a clean,
 * known state.
 *
 *   npm run clear -- --dry-run     # default: counts, changes nothing
 *   npm run clear -- --confirm     # for real
 *
 * Removes: results, rangoli marks, houses, teams, squads, registrations,
 * stand-ins, participants and gift records.
 *
 * Keeps: the event, the categories, the competitions, the accounts, the
 * judge teams, the settings and the audit log. Those took work to set up
 * and a rehearsal does not invalidate them.
 *
 * The audit log is kept on purpose. It is append-only by trigger, and the
 * record of what was done during a rehearsal is worth more than a tidy
 * table — if something behaves oddly on the day, the first question is
 * whether it also happened in rehearsal.
 *
 * Rehearses by default, like `restore`. A command that empties tables
 * should never do it because somebody pressed Enter twice.
 */

import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const confirm = process.argv.includes("--confirm");

const envPath = path.resolve(process.cwd(), ".env.local");
if (!fs.existsSync(envPath)) {
  console.error("No .env.local found. Run this from the project folder.");
  process.exit(1);
}

const env = {};
for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
  if (m) env[m[1]] = m[2];
}

const url = env.SUPABASE_DB_URL;
if (!url) {
  console.error("SUPABASE_DB_URL is not set in .env.local.");
  process.exit(1);
}

// Children before parents.
const TABLES = [
  "results",
  "rangoli_scores",
  "team_members",
  "registrations",
  "gift_records",
  "teams",
  "participants",
  "houses",
  "competition_helpers",
];

async function connect() {
  try {
    const strict = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: true } });
    await strict.connect();
    return strict;
  } catch (e) {
    if (!/self.signed|unable to verify/i.test(String(e.message))) throw e;
    console.warn("  (TLS certificate not verified)");
    const loose = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
    await loose.connect();
    return loose;
  }
}

const client = await connect();

console.log(confirm ? "  CLEARING FOR REAL\n" : "  rehearsal - nothing will be removed\n");

// A count first, whichever mode. Seeing the numbers before anything
// happens is how somebody notices they are about to wipe the real event
// rather than a rehearsal.
let total = 0;
for (const table of TABLES) {
  const { rows } = await client.query(`select count(*)::int as n from ${table}`);
  total += rows[0].n;
  console.log(`  ${String(rows[0].n).padStart(6)}  ${table}`);
}

if (total === 0) {
  console.log("\n  Nothing to clear.");
  await client.end();
  process.exit(0);
}

if (!confirm) {
  console.log(`\n  ${total} rows would be removed. Nothing was changed.`);
  console.log("  Take a backup first (npm run backup), then add --confirm.");
  await client.end();
  process.exit(0);
}

// Judge teams keep their accounts and their names, but a team that
// submitted in rehearsal must be able to submit again on the day.
await client.query("begin");
try {
  for (const table of TABLES) await client.query(`delete from ${table}`);
  await client.query("update judge_teams set submitted_at = null");
  await client.query("commit");
  console.log(`\n  ${total} rows removed. Judge teams can submit again.`);
  console.log("  Take a fresh backup now, so the event starts from a known state.");
} catch (e) {
  await client.query("rollback");
  console.error(`\n  FAILED, nothing changed: ${e.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
