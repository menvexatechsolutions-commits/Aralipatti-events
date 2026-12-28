/**
 * Put values into a dictionary line: fill("{n} houses", { n: 41 }).
 *
 * Three screens had each written their own copy of this. One copy, so a
 * line that renders right in Tamil renders right everywhere.
 */
export function fill(s: string, vars: Record<string, string | number>): string {
  return Object.entries(vars).reduce(
    (out, [k, v]) => out.split(`{${k}}`).join(String(v)),
    s,
  );
}
