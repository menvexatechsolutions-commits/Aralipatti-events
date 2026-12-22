/**
 * Resets someone's PIN. Run on your own machine.
 *
 *   npm run user:pin -- --phone 9876543210 --pin 123456
 *
 * A PIN cannot be read back, only replaced: the database holds a bcrypt
 * hash. This also clears any lockout, so it doubles as "let them back in".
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

for (const line of readFileSync(".env.local", "utf8").split("\n")) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}

const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i === -1 ? undefined : process.argv[i + 1]; };
const die = (m) => { console.error(`\n  ${m}\n`); process.exit(1); };

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) die("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.");

const phone = String(arg("phone") ?? "").replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
const pin = arg("pin");
if (!/^[6-9][0-9]{9}$/.test(phone)) die("--phone must be a 10-digit Indian mobile number.");
if (!/^[0-9]{4,6}$/.test(pin ?? "")) die("--pin must be 4 digits (6 is still accepted for PINs already issued).");

const supabase = createClient(url, key, { auth: { persistSession: false } });

const { data: list, error: listError } = await supabase.auth.admin.listUsers({ perPage: 200 });
if (listError) die(`Could not read the accounts: ${listError.message}`);

const user = (list.users ?? []).find((u) => u.email === `${phone}@aralipatti.local`);
if (!user) die(`No account for ${phone}.`);

const { error } = await supabase.auth.admin.updateUserById(user.id, { password: pinToPassword(pin) });
if (error) die(`Could not change the PIN: ${error.message}`);

// A new PIN means a fresh start, lockout included.
await supabase.rpc("auth_record_success", { p_phone: phone });

console.log(`\n  PIN changed for ${phone}. Any lockout is cleared.\n`);
