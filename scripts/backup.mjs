/**
 * Takes a copy of everything the event has recorded.
 *
 *   npm run backup
 *   npm run backup -- --out C:/backups
 *
 * Writes one JSON file. Run it on your own machine; it uses the database
 * URL from .env.local and never sends anything anywhere.
 *
 * Why a script and not a note saying "Supabase has backups": on the
 * morning of 15 January, the useful backup is the one taken at 9am and
 * sitting on a laptop in the room, not the one a support ticket might
 * restore in a day or two.
 */

import fs from "node:fs";
import path from "node:path";
import pg from "pg";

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

const outDir = (() => {
  const i = process.argv.indexOf("--out");
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : process.cwd();
})();

// Everything the event produces. Reference data (categories, settings) is
// included too: a backup you cannot read without the original database is
// not a backup.
const TABLES = [
  "events", "categories", "competitions", "profiles", "judge_teams",
  "houses", "rangoli_scores", "participants", "teams", "team_members",
  "registrations", "competition_helpers", "results", "gift_records",
  "settings", "audit_log",
];

async function connect() {
  // Verify the certificate first. Only fall back if the host genuinely
  // presents one we cannot chain — and say so, so it is never silent.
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

const dump = { takenAt: new Date().toISOString(), tables: {} };
let total = 0;

for (const table of TABLES) {
  try {
    const { rows } = await client.query(`select * from ${table}`);
    dump.tables[table] = rows;
    total += rows.length;
    console.log(`  ${String(rows.length).padStart(6)}  ${table}`);
  } catch (e) {
    console.warn(`  skipped ${table}: ${e.message}`);
  }
}

await client.end();

const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const file = path.join(outDir, `aralipatti-backup-${stamp}.json`);
fs.writeFileSync(file, JSON.stringify(dump, null, 2), "utf8");

console.log(`\n  ${total} rows written to ${file}`);
console.log("  This file holds phone numbers and children's names. Keep it off shared drives.");
