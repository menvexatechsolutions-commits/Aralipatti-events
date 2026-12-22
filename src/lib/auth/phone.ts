/**
 * Phone numbers are the username. People will type them with spaces, with
 * +91, or with a leading 0, and all three mean the same person.
 *
 * Supabase Auth wants an email address, so the phone number becomes one:
 * 9876543210 -> 9876543210@aralipatti.local. Nothing is ever sent to it.
 * `.local` can never be a real domain, so a stray password-reset mail
 * cannot leak to a stranger who happens to own the domain.
 */

const SYNTHETIC_DOMAIN = "aralipatti.local";

/** Strips +91, leading zero, spaces and dashes. Returns null if it is not a 10-digit Indian mobile. */
export function normalisePhone(input: string): string | null {
  const digits = (input ?? "").replace(/\D/g, "");

  let ten = digits;
  if (ten.length === 12 && ten.startsWith("91")) ten = ten.slice(2);
  else if (ten.length === 11 && ten.startsWith("0")) ten = ten.slice(1);

  // Indian mobile numbers start 6-9. Rejecting the rest early keeps
  // nonsense out of auth.users, where it is awkward to clean up.
  if (!/^[6-9][0-9]{9}$/.test(ten)) return null;
  return ten;
}

export function phoneToEmail(phone: string): string {
  return `${phone}@${SYNTHETIC_DOMAIN}`;
}

/**
 * Four digits. Digits only, so the numeric keypad is all anyone needs.
 *
 * Six was never a security decision — it was Supabase's minimum password
 * length leaking into what a person has to remember. An organiser standing
 * in a field with wet hands types four digits noticeably faster, and the
 * lockout is what actually stops guessing: five wrong tries locks the
 * account for fifteen minutes, which is 480 attempts a day against 10,000
 * combinations.
 *
 * Six-digit PINs already issued keep working, so nobody is locked out by
 * this change.
 */
export function isValidPin(pin: string): boolean {
  return /^[0-9]{4,6}$/.test(pin ?? "");
}

/** What a PIN the app issues looks like. */
export const PIN_LENGTH = 4;

/**
 * Supabase still enforces six characters on a password, so the PIN is
 * padded before it ever reaches Supabase — never before it is shown to a
 * person. The prefix is fixed and public; it adds no secrecy and is not
 * meant to. It exists so a four-digit PIN can be stored at all.
 *
 * Padding only applies to PINs shorter than six, so the six-digit PINs
 * already issued are passed through unchanged and keep working.
 */
export function pinToPassword(pin: string): string {
  return pin.length >= 6 ? pin : `pin-${pin}`;
}
