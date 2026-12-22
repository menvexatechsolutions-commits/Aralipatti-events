/**
 * Puts a backup back.
 *
 *   npm run restore -- path/to/backup.json            # rehearsal, changes nothing
 *   npm run restore -- path/to/backup.json --confirm  # for real
 *
 * Without --confirm it does the whole restore inside a transaction and
 * then rolls it back, reporting exactly what would have happened. That is
 * the default on purpose: the first time anyone runs this will be a bad
 * morning, and the rehearsal must be the thing that happens by accident,
 * not the overwrite.
 *
 * Existing rows with the same id are left alone. Restoring is for putting
 * back what was lost, not for undoing what people have done since.
 */

import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const file = process.argv[2];
const confirm = process.argv.includes("--confirm");
const prove = process.argv.includes("--prove");

if (!file || !fs.existsSync(file)) {
  console.error("Usage: npm run restore -- <backup.json> [--confirm]");
  process.exit(1);
}

const envPath = path.resolve(process.cwd(), ".env.local");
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

const dump = JSON.parse(fs.readFileSync(file, "utf8"));
console.log(`  backup taken ${dump.takenAt}`);
console.log(
  confirm
    ? "  RESTORING FOR REAL\n"
    : prove
      ? "  full rehearsal: everything is cleared and put back, then rolled back\n"
      : "  rehearsal - nothing will be kept\n",
);

// Parents before children, so foreign keys hold as rows go in.
const ORDER = [
  "events", "categories", "competitions", "profiles", "judge_teams",
  "houses", "rangoli_scores", "participants", "teams", "team_members",
  "registrations", "competition_helpers", "results", "gift_records",
  "settings", "audit_log",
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
await client.query("begin");

// profiles.id points at auth.users, which a JSON file cannot recreate.
// Restoring the rows matters more than the link, which the admin screen
// repairs when the accounts are made again.
await client.query("alter table profiles drop constraint if exists profiles_id_fkey");

let total = 0;

try {
  // A rehearsal against a database that still holds the rows proves
  // nothing: every insert is skipped by `on conflict do nothing` and the
  // count reads zero. `--prove` empties the tables first, inside the same
  // transaction that is about to be rolled back, so the restore runs
  // against the empty database it would face for real.
  if (prove && !confirm) {
    // The audit log is append-only and a trigger enforces it, which is
    // exactly right and only in the way here. A real restore meets an
    // empty database and never deletes anything; the rehearsal has to,
    // so the trigger is switched off for the length of a transaction
    // that is about to be thrown away.
    await client.query("alter table audit_log disable trigger audit_immutable");
    for (const table of [...ORDER].reverse()) {
      await client.query(`delete from ${table}`);
    }
  }

  for (const table of ORDER) {
    const rows = dump.tables?.[table] ?? [];
    if (rows.length === 0) continue;

    const columns = Object.keys(rows[0]);
    const quoted = columns.map((c) => `"${c}"`).join(", ");
    const placeholders = columns.map((_, i) => `$${i + 1}`).join(", ");

    // Which columns are json, asked of the database rather than guessed
    // from the values. Guessing fails both ways: a jsonb column holding
    // the string "தமிழ்" arrives as a plain JS string and must be
    // re-encoded, while a text[] column arrives as a JS array and must
    // not be — encode that one and Postgres rejects "[]" as a malformed
    // array literal.
    const { rows: types } = await client.query(
      `select column_name, data_type, is_identity, identity_generation
         from information_schema.columns
        where table_schema = 'public' and table_name = $1`,
      [table],
    );
    const isJson = new Set(
      types.filter((t) => t.data_type === "jsonb" || t.data_type === "json")
           .map((t) => t.column_name),
    );

    // The audit log's id is `generated always as identity`, which refuses
    // an explicit value. Keeping the original ids matters more than the
    // sequence: an audit entry that changes its number between a backup
    // and a restore is no longer the entry somebody wrote down.
    const hasAlwaysIdentity = types.some(
      (t) => t.is_identity === "YES" && t.identity_generation === "ALWAYS" && columns.includes(t.column_name),
    );
    const overriding = hasAlwaysIdentity ? " overriding system value" : "";

    let written = 0;
    for (const row of rows) {
      const values = columns.map((c) => {
        const v = row[c];
        if (v === null || v === undefined) return null;
        if (isJson.has(c)) return JSON.stringify(v);
        return v;
      });
      const r = await client.query(
        `insert into ${table} (${quoted})${overriding} values (${placeholders}) on conflict do nothing`,
        values,
      );
      written += r.rowCount;
    }

    total += written;
    console.log(`  ${String(written).padStart(6)} / ${String(rows.length).padEnd(6)} ${table}`);
  }

  if (confirm) {
    await client.query("commit");
    console.log(`\n  ${total} rows restored.`);
  } else {
    await client.query("rollback");
    console.log(`\n  ${total} rows would be restored. Nothing was changed.`);
    console.log("  Add --confirm to do it for real.");
  }
} catch (e) {
  await client.query("rollback");
  console.error(`\n  FAILED, nothing changed: ${e.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
