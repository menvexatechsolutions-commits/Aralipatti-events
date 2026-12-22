/**
 * Rupees for reading, paise for storing.
 *
 * The notebook says "₹ 500". Storing 500.00 as a float and adding two
 * hundred of them is how a collection ends up a few paise short of what
 * everybody remembers putting in, so the database holds whole paise and
 * only these two functions ever convert.
 *
 * This file imports nothing. It is used by a screen that runs in the
 * browser as well as by the server, and anything that reaches for
 * `next/headers` cannot be imported into a browser component.
 */

export type Donation = {
  id: string;
  donor_name: string;
  place: string | null;
  phone: string | null;
  amount: number;          // paise
  kind: "cash" | "upi" | "kind";
  note: string | null;
  received_on: string;     // yyyy-mm-dd
};

export function toPaise(rupees: string): number | null {
  const cleaned = (rupees ?? "").replace(/[\s,₹]/g, "");
  if (!/^[0-9]+(\.[0-9]{1,2})?$/.test(cleaned)) return null;
  const [whole, frac = ""] = cleaned.split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0"));
}

export function toRupees(paise: number): string {
  const sign = paise < 0 ? "-" : "";
  const abs = Math.abs(paise);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  // Indian grouping: 1,00,000 rather than 100,000. Anything else looks
  // wrong to the person checking the total against their own notebook.
  const grouped = whole.toLocaleString("en-IN");
  return frac === 0 ? `${sign}${grouped}` : `${sign}${grouped}.${String(frac).padStart(2, "0")}`;
}
