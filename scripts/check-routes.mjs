/**
 * Checks that every screen and endpoint refuses a stranger.
 *
 *   npm run check:routes -- http://localhost:3000
 *
 * Written as a script rather than a note in a document, because the thing
 * this catches — a guard that reads correctly and does nothing — is
 * invisible on the page and invisible in the types. One did get through:
 * `requireRole` returns `{ user }` or `{ denied }`, never null, so
 * `if (!user)` was always false and the winner-list CSV answered
 * everybody.
 */

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");

// path, what an unauthenticated visitor must get
const PRIVATE = [
  ["/admin", [307, 302]],
  ["/admin/approvals", [307, 302]],
  ["/admin/competitions", [307, 302]],
  ["/admin/houses", [307, 302]],
  ["/admin/people", [307, 302]],
  ["/admin/rangoli", [307, 302]],
  ["/admin/share", [307, 302]],
  ["/admin/donors", [307, 302]],
  ["/admin/requests", [307, 302]],
  ["/admin/export", [307, 302]],
  ["/admin/export/print", [307, 302]],
  ["/organiser", [307, 302]],
  ["/judge", [307, 302]],
  ["/account", [307, 302]],
  ["/api/admin/people", [401, 403]],
  ["/api/admin/export", [401, 403]],
];

const PUBLIC = [
  ["/", [200]],
  ["/results", [200]],
  ["/login", [200]],
  ["/request", [200]],
  ["/robots.txt", [200]],
  ["/api/health", [200, 503]],
  // Answers {role: null} for a villager. If this ever 404s the public
  // footer quietly keeps saying "sign in" to a signed-in admin, who then
  // has no way home, so it is worth catching here rather than in a field.
  ["/api/auth/whoami", [200]],
];

let failed = 0;

async function check(path, want, kind) {
  let status;
  try {
    const r = await fetch(base + path, { redirect: "manual" });
    status = r.status;
  } catch (e) {
    console.log(`FAIL  ${path} — ${e.message}`);
    failed++;
    return;
  }
  const ok = want.includes(status);
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${kind.padEnd(8)} ${path.padEnd(24)} ${status}` +
              (ok ? "" : `  (wanted ${want.join(" or ")})`));
}

for (const [path, want] of PRIVATE) await check(path, want, "private");
for (const [path, want] of PUBLIC) await check(path, want, "public");

console.log(failed === 0 ? `\nAll ${PRIVATE.length + PUBLIC.length} routes behave.` : `\n${failed} FAILED`);
process.exit(failed === 0 ? 0 : 1);
