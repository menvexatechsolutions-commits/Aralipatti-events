/**
 * Creates a sign-in account. Run it on your own machine, never on a server.
 *
 *   npm run user:create -- --phone 9876543210 --name "Yogesh" --role admin
 *   npm run user:create -- --phone 9876500000 --name "Kavitha" --role judge --team <judge_team_id>
 *
 * This is the only way the first admin can exist: the app itself refuses to
 * create accounts without an admin already signed in, which would otherwise
 * leave a public "make me an admin" door open on the live site.
 *
 * It needs SUPABASE_SERVICE_ROLE_KEY, which bypasses every security policy.
 * That is why this is a script you run deliberately and not a page.
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

/**
 * Supabase still enforces six characters on a password, so a four-digit
 * PIN is padded before it reaches Supabase — the same padding the app
 * uses in src/lib/auth/phone.ts. The prefix is fixed and public; it adds
 * no secrecy and is not meant to. Six-digit PINs pass through unchanged,
 * so the ones already issued keep working.
 */
function pinToPassword(pin) {
  return pin.length >= 6 ? pin : `pin-${pin}`;
}

function loadEnv() {
  try {
    for (const line of readFileSync(".env.local", "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch {
    // .env.local is optional if the variables are already exported
  }
}

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
}

function die(message) {
  console.error(`\n  ${message}\n`);
  process.exit(1);
}

loadEnv();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) die("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.");

const phone = String(arg("phone") ?? "").replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
const name = arg("name");
const role = arg("role");
const team = arg("team");
let pin = arg("pin");

if (!/^[6-9][0-9]{9}$/.test(phone)) die("--phone must be a 10-digit Indian mobile number.");
if (!name) die("--name is required.");
if (!["admin", "organiser", "judge"].includes(role ?? "")) die("--role must be admin, organiser or judge.");
if (role === "judge" && !team) die("A judge needs --team <judge_team_id>. Find it in the judge_teams table.");
if (role !== "judge" && team) die("Only a judge can have a --team.");

if (pin) {
  if (!/^[0-9]{4,6}$/.test(pin)) die("--pin must be 4 digits (6 is still accepted for PINs already issued).");
} else {
  // Six digits, never starting with 0, so nobody loses a digit writing it down.
  pin = String(Math.floor(100000 + Math.random() * 900000));
}

const supabase = createClient(url, serviceKey, { auth: { persistSession: false } });
const email = `${phone}@aralipatti.local`;

const { data: created, error: createError } = await supabase.auth.admin.createUser({
  email,
  password: pinToPassword(pin),
  email_confirm: true,
  app_metadata: { role, full_name: name, phone },
});

if (createError) {
  if (/already/i.test(createError.message)) die(`${phone} already has an account. Reset the PIN instead.`);
  die(`Could not create the account: ${createError.message}`);
}

const { error: profileError } = await supabase.from("profiles").insert({
  id: created.user.id,
  phone,
  full_name: name,
  role,
  judge_team_id: team ?? null,
});

if (profileError) {
  // Roll back, or the phone number is taken by an account that can sign in
  // but has no role, and nobody can work out why.
  await supabase.auth.admin.deleteUser(created.user.id);
  die(`Could not create the profile, so the account was removed again: ${profileError.message}`);
}

console.log(`
  Account created

    Name   ${name}
    Phone  ${phone}
    Role   ${role}${team ? `\n    Team   ${team}` : ""}
    PIN    ${pin}

  Give the PIN to them directly. It is not stored anywhere readable —
  the database holds only a bcrypt hash — so if it is lost it has to be reset.
`);
