/**
 * Runs a .sql file against the project database and prints what comes back.
 *
 *   npm run sql -- supabase/tests/001_constraints_test.sql
 *
 * Reads SUPABASE_DB_URL from .env.local, which is gitignored. The password
 * is never printed, not even in an error message.
 */
import { readFileSync } from "node:fs";
import pg from "pg";

function loadEnv() {
  try {
    for (const line of readFileSync(".env.local", "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch {}
}

const hide = (text) => String(text).replace(/:\/\/[^@]*@/, "://***:***@");

loadEnv();

const url = process.env.SUPABASE_DB_URL;
const file = process.argv[2];

if (!url) {
  console.error("\n  SUPABASE_DB_URL is not set in .env.local\n");
  process.exit(1);
}
if (!file) {
  console.error("\n  Usage: npm run sql -- <path to .sql file>\n");
  process.exit(1);
}

const sql = readFileSync(file, "utf8");
// Verify the certificate properly first. Only fall back to an unverified
// connection if that fails, and say so out loud: rejectUnauthorized: false
// silently accepts anyone claiming to be the database.
async function connect() {
  for (const ssl of [{ rejectUnauthorized: true }, { rejectUnauthorized: false }]) {
    const candidate = new pg.Client({ connectionString: url, ssl });
    try {
      await candidate.connect();
      if (!ssl.rejectUnauthorized) console.warn("  (TLS certificate not verified)");
      return candidate;
    } catch (error) {
      await candidate.end().catch(() => {});
      if (ssl.rejectUnauthorized && /certificate|self[- ]signed|CERT/i.test(error.message)) continue;
      console.error(`\n  Could not connect: ${hide(error.message)}\n`);
      process.exit(1);
    }
  }
  process.exit(1);
}

const client = await connect();

try {
  const results = await client.query(sql);
  const sets = Array.isArray(results) ? results : [results];

  let printed = 0;
  let failures = 0;

  for (const set of sets) {
    if (!set.rows?.length) continue;
    for (const row of set.rows) {
      const values = Object.values(row);
      const line = values.length === 1 ? String(values[0]) : JSON.stringify(row);
      if (/^FAIL/.test(line)) failures += 1;
      console.log(`  ${line}`);
      printed += 1;
    }
  }

  if (!printed) console.log("\n  Success. No rows returned.\n");
  else console.log(`\n  ${printed} row(s), ${failures} FAIL\n`);

  process.exitCode = failures > 0 ? 1 : 0;
} catch (error) {
  console.error(`\n  SQL error: ${hide(error.message)}`);
  if (error.position) console.error(`  at character ${error.position}`);
  console.error("");
  process.exitCode = 1;
} finally {
  await client.end();
}
