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
 * Supabase enforces a 6-character minimum on passwords, so the PIN is six
 * digits, not four. Digits only, so the numeric keypad is all anyone needs.
 */
export function isValidPin(pin: string): boolean {
  return /^[0-9]{6}$/.test(pin ?? "");
}

export const PIN_LENGTH = 6;
