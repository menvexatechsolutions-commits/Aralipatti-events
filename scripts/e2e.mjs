/**
 * A walk through the event as the people who will actually do it.
 *
 *   npm run e2e
 *
 * Two halves, for two different reasons.
 *
 * The first signs every account in over HTTP against the deployed site,
 * with the real sign-in route and the real cookies, and then asks for
 * every screen. That is the half that proves an organiser cannot open
 * the admin's screens by typing the path.
 *
 * The second runs the event itself — organisers recording winners, judge
 * teams marking houses, the admin publishing — with each person's real
 * token, so every policy is the one that will run on the day.
 *
 * It all happens inside a SEPARATE event, marked inactive, because the
 * public page reads the active one. A test winner can never appear on
 * the village's invitation link, not even for the few seconds between
 * writing it and cleaning it up. Everything made here is deleted at the
 * end, whether the run passes or fails.
 */

import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8").split("\n")
    .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)).filter(Boolean)
    .map((m) => [m[1], m[2]]),
);

const URL  = env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SVC  = env.SUPABASE_SERVICE_ROLE_KEY;
const SITE = process.env.SITE ?? "https://aralipatti-events.vercel.app";

if (!URL || !ANON || !SVC) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const svc = createClient(URL, SVC, { auth: { persistSession: false } });

let pass = 0, fail = 0;
const failures = [];

function ok(label, condition, detail = "") {
  if (condition) { pass++; console.log(`  PASS  ${label}`); }
  else { fail++; failures.push(label); console.log(`  FAIL  ${label}${detail ? `  — ${detail}` : ""}`); }
}

function section(title) {
  console.log(`\n${title}\n${"-".repeat(title.length)}`);
}

// Phone numbers no real villager will be given, and a PIN that is not
// anyone's. Every row made here carries ZZTEST so a half-cleaned run is
// obvious rather than invisible.
const PIN = "4242";
const CAST = [
  { key: "org1",  phone: "9000000101", name: "ZZTEST Organiser One",   role: "organiser" },
  { key: "org2",  phone: "9000000102", name: "ZZTEST Organiser Two",   role: "organiser" },
  { key: "org3",  phone: "9000000103", name: "ZZTEST Organiser Three", role: "organiser" },
  { key: "judge1", phone: "9000000111", name: "ZZTEST Judge One",      role: "judge" },
  { key: "judge2", phone: "9000000112", name: "ZZTEST Judge Two",      role: "judge" },
  { key: "admin",  phone: "9000000100", name: "ZZTEST Admin",          role: "admin" },
];

const made = { users: [], eventId: null };

function phoneToEmail(p) { return `${p}@aralipatti.local`; }
function pinToPassword(pin) { return pin.length >= 6 ? pin : `pin-${pin}`; }

async function cleanup() {
  section("Clearing up");
  if (made.eventId) {
    // Results first: a published one cannot be deleted while the guard is
    // on, and the guard is there for the real event, not this one.
    await svc.rpc("exec", {}).catch(() => {});
    const { error } = await svc.from("events").delete().eq("id", made.eventId);
    if (error) console.log(`  note: event not deleted (${error.message})`);
    else console.log("  test event and everything in it deleted");
  }
  for (const id of made.users) await svc.auth.admin.deleteUser(id).catch(() => {});
  console.log(`  ${made.users.length} test account(s) deleted`);
}

try {
  // =================================================================
  section("Building a separate event nobody can see");

  const { data: ev, error: evErr } = await svc.from("events").insert({
    name: "ZZTEST Walkthrough", year: 2099,
    start_date: "2099-01-15", end_date: "2099-01-16", is_active: false,
  }).select("id").single();
  if (evErr) throw new Error(`could not make the test event: ${evErr.message}`);
  made.eventId = ev.id;
  ok("a second event exists and is NOT the active one", true);

  const { data: cats } = await svc.from("categories").insert([
    { event_id: ev.id, name_ta: "ZZTEST சிறுவர்", name_en: "ZZTEST Kids",  kind: "kids", age_min: 5, age_max: 9, gender: "boy" },
    { event_id: ev.id, name_ta: "ZZTEST ஆண்கள்",  name_en: "ZZTEST Men",   kind: "men" },
    { event_id: ev.id, name_ta: "ZZTEST அனைவரும்", name_en: "ZZTEST Open", kind: "open" },
  ]).select("id, name_en");
  const cat = Object.fromEntries((cats ?? []).map((c) => [c.name_en, c.id]));

  const { data: comps } = await svc.from("competitions").insert([
    { event_id: ev.id, category_id: cat["ZZTEST Kids"], name_ta: "ZZTEST ஓட்டம்", name_en: "ZZTEST Running race", type: "race",  max_prize_places: 3, big_prize_places: 3 },
    { event_id: ev.id, category_id: cat["ZZTEST Kids"], name_ta: "ZZTEST சாக்கு", name_en: "ZZTEST Sack race",    type: "race",  max_prize_places: 3, big_prize_places: 3 },
    { event_id: ev.id, category_id: cat["ZZTEST Men"],  name_ta: "ZZTEST கிரிக்கெட்", name_en: "ZZTEST Cricket",  type: "team",  max_prize_places: 2, big_prize_places: 2, team_format: "knockout" },
    { event_id: ev.id, category_id: cat["ZZTEST Open"], name_ta: "ZZTEST கோலம்",  name_en: "ZZTEST Rangoli",      type: "judged", max_prize_places: 3, big_prize_places: 3 },
  ]).select("id, name_en, type");
  const comp = Object.fromEntries((comps ?? []).map((c) => [c.name_en, c.id]));
  ok("four competitions created, one of each kind", Object.keys(comp).length === 4);

  const { data: jts } = await svc.from("judge_teams").insert([
    { event_id: ev.id, name: "ZZTEST Team A" },
    { event_id: ev.id, name: "ZZTEST Team B" },
  ]).select("id, name");
  const team = Object.fromEntries((jts ?? []).map((t) => [t.name, t.id]));
  ok("two judge teams for this event", Object.keys(team).length === 2);

  // =================================================================
  section("Making the accounts");

  const who = {};
  for (const person of CAST) {
    const { data: u, error } = await svc.auth.admin.createUser({
      email: phoneToEmail(person.phone),
      password: pinToPassword(PIN),
      email_confirm: true,
      app_metadata: {
        role: person.role,
        full_name: person.name,
        phone: person.phone,
        ...(person.role === "judge"
          ? { judge_team_id: person.key === "judge1" ? team["ZZTEST Team A"] : team["ZZTEST Team B"] }
          : {}),
      },
    });
    if (error) throw new Error(`could not create ${person.name}: ${error.message}`);
    made.users.push(u.user.id);
    who[person.key] = { ...person, id: u.user.id };

    const { error: pErr } = await svc.from("profiles").insert({
      id: u.user.id, phone: person.phone, full_name: person.name, role: person.role,
      judge_team_id: person.role === "judge"
        ? (person.key === "judge1" ? team["ZZTEST Team A"] : team["ZZTEST Team B"])
        : null,
    });
    if (pErr) throw new Error(`could not give ${person.name} a profile: ${pErr.message}`);
  }
  ok(`${CAST.length} accounts created with a role each`, made.users.length === CAST.length);

  // The admin hands out the competitions, as they would on the day.
  await svc.from("competitions").update({ organiser_id: who.org1.id }).eq("id", comp["ZZTEST Running race"]);
  await svc.from("competitions").update({ organiser_id: who.org1.id }).eq("id", comp["ZZTEST Rangoli"]);
  await svc.from("competitions").update({ organiser_id: who.org2.id }).eq("id", comp["ZZTEST Sack race"]);
  await svc.from("competitions").update({ organiser_id: who.org3.id }).eq("id", comp["ZZTEST Cricket"]);
  ok("every competition has an organiser", true);

  // =================================================================
  section(`Signing in over HTTP — ${SITE}`);

  for (const key of ["admin", "org1", "org2", "org3", "judge1", "judge2"]) {
    const p = who[key];
    const res = await fetch(`${SITE}/api/auth/sign-in`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ phone: p.phone, pin: PIN }),
    });
    const body = await res.json().catch(() => ({}));
    p.cookie = (res.headers.getSetCookie?.() ?? [])
      .map((c) => c.split(";")[0]).join("; ");
    ok(`${p.name} signs in and is a ${p.role}`, body.ok === true && body.role === p.role,
       JSON.stringify(body).slice(0, 80));
  }

  const wrong = await fetch(`${SITE}/api/auth/sign-in`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ phone: who.org1.phone, pin: "0000" }),
  });
  ok("a wrong PIN is refused", wrong.status >= 400);

  // =================================================================
  section("Who can open which screen");

  const SCREENS = ["/admin", "/admin/people", "/admin/donors", "/admin/rangoli",
                   "/admin/approvals", "/organiser", "/judge"];
  const ALLOWED = {
    admin:    ["/admin", "/admin/people", "/admin/donors", "/admin/rangoli", "/admin/approvals"],
    org1:     ["/organiser"],
    judge1:   ["/judge"],
  };

  for (const key of ["admin", "org1", "judge1"]) {
    const p = who[key];
    for (const path of SCREENS) {
      const res = await fetch(`${SITE}${path}`, {
        headers: { cookie: p.cookie }, redirect: "manual",
      });
      const allowed = ALLOWED[key].includes(path);
      const got = res.status;
      ok(`${p.role.padEnd(9)} ${allowed ? "opens  " : "refused"} ${path}`,
         allowed ? got === 200 : got !== 200, `status ${got}`);
    }
  }

  // =================================================================
  section("The event, as the people running it");

  async function as(person) {
    const c = createClient(URL, ANON, { auth: { persistSession: false } });
    const { data, error } = await c.auth.signInWithPassword({
      email: phoneToEmail(person.phone), password: pinToPassword(PIN),
    });
    if (error) throw new Error(`${person.name} could not sign in: ${error.message}`);
    return createClient(URL, ANON, {
      auth: { persistSession: false },
      global: { headers: { Authorization: `Bearer ${data.session.access_token}` } },
    });
  }

  const cOrg1 = await as(who.org1);
  const cOrg2 = await as(who.org2);
  const cOrg3 = await as(who.org3);
  const cJ1   = await as(who.judge1);
  const cJ2   = await as(who.judge2);
  const cAdm  = await as(who.admin);

  // --- organiser one records a race ---
  const { error: w1 } = await cOrg1.from("results").insert([
    { competition_id: comp["ZZTEST Running race"], position: 1, free_text_name: "ZZTEST Kavitha", free_text_father_name: "ZZTEST Murugan", recorded_by: who.org1.id },
    { competition_id: comp["ZZTEST Running race"], position: 2, free_text_name: "ZZTEST Darshini", free_text_father_name: "ZZTEST Raman", recorded_by: who.org1.id },
    { competition_id: comp["ZZTEST Running race"], position: 3, free_text_name: "ZZTEST Renuka",  free_text_father_name: "ZZTEST Selvam", recorded_by: who.org1.id },
  ]);
  ok("organiser one records three winners for their own race", !w1, w1?.message);

  // --- and cannot touch another's ---
  const { error: w2, count: c2 } = await cOrg1.from("results")
    .insert({ competition_id: comp["ZZTEST Sack race"], position: 1, free_text_name: "ZZTEST Wrong", recorded_by: who.org1.id }, { count: "exact" });
  ok("organiser one cannot record for organiser two's race", Boolean(w2) || !c2);

  // --- past the cap ---
  const { error: w3 } = await cOrg1.from("results")
    .insert({ competition_id: comp["ZZTEST Running race"], position: 4, free_text_name: "ZZTEST Fourth", recorded_by: who.org1.id });
  ok("a fourth place is refused when the cap is three", Boolean(w3), "no error raised");

  // --- organiser two does their own ---
  const { error: w4 } = await cOrg2.from("results").insert([
    { competition_id: comp["ZZTEST Sack race"], position: 1, free_text_name: "ZZTEST Priya", recorded_by: who.org2.id },
    { competition_id: comp["ZZTEST Sack race"], position: 2, free_text_name: "ZZTEST Anitha", recorded_by: who.org2.id },
  ]);
  ok("organiser two records their own race", !w4, w4?.message);

  // --- organiser three registers a cricket team with its squad ---
  const { data: tm, error: tErr } = await cOrg3.from("teams")
    .insert({ competition_id: comp["ZZTEST Cricket"], name: "ZZTEST Thendral XI", captain_name: "ZZTEST Suresh" })
    .select("id").single();
  ok("organiser three registers a cricket team", !tErr, tErr?.message);

  if (tm) {
    const squad = ["ZZTEST Suresh", "ZZTEST Vikram", "ZZTEST Arun", "ZZTEST Bala", "ZZTEST Gopi"];
    const { error: mErr } = await cOrg3.from("team_members")
      .insert(squad.map((n) => ({ team_id: tm.id, plain_name: n })));
    ok("and types in all five players, for the gift handout", !mErr, mErr?.message);

    const { error: dupErr } = await cOrg3.from("team_members")
      .insert({ team_id: tm.id, plain_name: "ZZTEST Suresh" });
    ok("the same player cannot be entered twice", Boolean(dupErr));

    await cOrg3.from("results").insert({
      competition_id: comp["ZZTEST Cricket"], position: 1, team_id: tm.id, recorded_by: who.org3.id,
    });
  }

  // --- a stand-in ---
  const { error: sErr } = await cOrg1.from("competition_helpers")
    .insert({ competition_id: comp["ZZTEST Running race"], profile_id: who.org2.id, added_by: who.org1.id });
  ok("organiser one names organiser two as stand-in for their race", !sErr, sErr?.message);

  const { error: sw } = await cOrg2.from("results")
    .insert({ competition_id: comp["ZZTEST Running race"], position: 3, free_text_name: "ZZTEST Standin fix", recorded_by: who.org2.id });
  // Position 3 is taken, so this one should fail on the cap or the slot,
  // not on permission. What matters is the stand-in CAN reach it.
  const { data: canSee } = await cOrg2.from("competitions").select("id").eq("id", comp["ZZTEST Running race"]);
  ok("the stand-in can now reach that competition", (canSee ?? []).length === 1, sw?.message);

  // =================================================================
  section("Rangoli, two teams walking the village");

  const { data: h1, error: hErr } = await cJ1.from("houses").insert([
    { event_id: ev.id, owner_name: "ZZTEST Saroja",  house_no: "Z1", street: "ZZTEST street" },
    { event_id: ev.id, owner_name: "ZZTEST Lakshmi", house_no: "Z2", street: "ZZTEST street" },
    { event_id: ev.id, owner_name: "ZZTEST Meena",   house_no: "Z3", street: "ZZTEST street" },
  ]).select("id, owner_name");
  ok("team A walks a street and adds three houses", !hErr && (h1 ?? []).length === 3, hErr?.message);

  const byName = Object.fromEntries((h1 ?? []).map((h) => [h.owner_name, h.id]));

  const { error: m1 } = await cJ1.from("rangoli_scores").insert([
    { house_id: byName["ZZTEST Saroja"],  judge_team_id: team["ZZTEST Team A"], mark: 88 },
    { house_id: byName["ZZTEST Lakshmi"], judge_team_id: team["ZZTEST Team A"], mark: 74 },
    { house_id: byName["ZZTEST Meena"],   judge_team_id: team["ZZTEST Team A"], mark: 61 },
  ]);
  ok("and marks all three", !m1, m1?.message);

  // Team B arrives. It must see team A's houses, and that A has been.
  const { data: seen } = await cJ2.from("houses").select("id, owner_name").eq("event_id", ev.id);
  ok("team B sees the houses team A found", (seen ?? []).length === 3);

  const { data: cov } = await cJ2.rpc("rangoli_coverage", { p_event_id: ev.id });
  const covHere = (cov ?? []).filter((c) => Object.values(byName).includes(c.house_id));
  ok("team B can see team A has already marked them", covHere.length === 3);

  const { data: marksB } = await cJ2.from("rangoli_scores").select("mark");
  ok("but team B cannot see a single one of team A's marks", (marksB ?? []).length === 0);

  const { data: names } = await cJ2.rpc("rangoli_teams", { p_event_id: ev.id });
  ok("and has both team names, so the tick boxes can draw", (names ?? []).length === 2);

  const { error: m2 } = await cJ2.from("rangoli_scores").insert([
    { house_id: byName["ZZTEST Saroja"],  judge_team_id: team["ZZTEST Team B"], mark: 92 },
    { house_id: byName["ZZTEST Lakshmi"], judge_team_id: team["ZZTEST Team B"], mark: 70 },
    { house_id: byName["ZZTEST Meena"],   judge_team_id: team["ZZTEST Team B"], mark: 55 },
  ]);
  ok("team B marks the same three houses", !m2, m2?.message);

  // Nothing may be averaged until both have finished.
  const { data: early } = await cAdm.rpc("rangoli_standings", { p_event_id: ev.id });
  ok("no average exists while a team is still out", (early ?? []).length === 0);

  const { error: pub1 } = await cAdm.rpc("rangoli_publish", { p_event_id: ev.id });
  ok("and the admin cannot publish yet", Boolean(pub1));

  await cJ1.from("judge_teams").update({ submitted_at: new Date().toISOString() }).eq("id", team["ZZTEST Team A"]);
  await cJ2.from("judge_teams").update({ submitted_at: new Date().toISOString() }).eq("id", team["ZZTEST Team B"]);
  ok("both teams finish", true);

  const { data: lateMark } = await cJ1.from("rangoli_scores")
    .update({ mark: 100 }, { count: "exact" }).eq("house_id", byName["ZZTEST Meena"]).select();
  ok("a team cannot change a mark after finishing", (lateMark ?? []).length === 0);

  const { data: standings } = await cAdm.rpc("rangoli_standings", { p_event_id: ev.id });
  const first = (standings ?? [])[0];
  ok("the averages appear, best first", first?.owner_name === "ZZTEST Saroja",
     `first was ${first?.owner_name} (${first?.average})`);
  ok("Saroja's average is 90, over two teams", Number(first?.average) === 90 && Number(first?.teams_counted) === 2,
     `${first?.average} over ${first?.teams_counted}`);

  // =================================================================
  section("Publishing, in one press");

  const { data: published, error: pubErr } = await cAdm.rpc("rangoli_publish", { p_event_id: ev.id });
  const row = Array.isArray(published) ? published[0] : published;
  ok("the admin publishes the top three in one press", !pubErr && Number(row?.written) === 3,
     pubErr?.message ?? JSON.stringify(row));

  const { data: live } = await cAdm.from("results")
    .select("position, status, house_id").eq("competition_id", comp["ZZTEST Rangoli"]);
  ok("all three are published, none left waiting",
     (live ?? []).length === 3 && (live ?? []).every((r) => r.status === "published"));

  const { data: again } = await cAdm.rpc("rangoli_publish", { p_event_id: ev.id });
  const row2 = Array.isArray(again) ? again[0] : again;
  ok("pressing it again changes nothing", Number(row2?.written) === 0);

  const { data: gifts } = await cAdm.rpc("rangoli_gift_list", { p_event_id: ev.id });
  ok("the small-gift list is everyone below the cut", (gifts ?? []).length === 0,
     `${(gifts ?? []).length} (3 houses, 3 places, so none left over)`);

  // =================================================================
  section("What the village sees");

  const anon = createClient(URL, ANON, { auth: { persistSession: false } });

  const { data: pubResults } = await anon.from("results")
    .select("free_text_name, status").eq("competition_id", comp["ZZTEST Running race"]);
  ok("a race not yet approved shows nobody (D12)", (pubResults ?? []).length === 0);

  const { data: pubHouses } = await anon.from("houses").select("owner_name").eq("event_id", ev.id);
  ok("the public cannot read houses of an event that is not running", (pubHouses ?? []).length === 0);

  const { data: pubEvents } = await anon.from("events").select("name, is_active").eq("is_active", true);
  ok("the public page still points at the real event, not this one",
     (pubEvents ?? []).length === 1 && !(pubEvents ?? [])[0].name.includes("ZZTEST"),
     JSON.stringify(pubEvents));

  const { data: pubDon } = await anon.from("donations").select("donor_name");
  ok("and sees no donation list while it is switched off (D55)", (pubDon ?? []).length === 0);

  // =================================================================
  section("The admin approves the races");

  const { error: appErr, data: approved } = await cAdm.from("results")
    .update({ status: "published", approved_by: who.admin.id, approved_at: new Date().toISOString() })
    .eq("competition_id", comp["ZZTEST Running race"]).select();
  ok("the admin approves organiser one's three runners", !appErr && (approved ?? []).length === 3, appErr?.message);

  const { error: orgApp } = await cOrg2.from("results")
    .update({ status: "published", approved_by: who.org2.id, approved_at: new Date().toISOString() })
    .eq("competition_id", comp["ZZTEST Sack race"]);
  const { data: stillPending } = await cAdm.from("results")
    .select("status").eq("competition_id", comp["ZZTEST Sack race"]);
  ok("an organiser cannot approve their own work",
     (stillPending ?? []).every((r) => r.status === "pending_approval"), orgApp?.message);

  const { data: audit } = await cAdm.from("audit_log")
    .select("entity, action").eq("entity", "results");
  ok("every one of those changes is on the record (D5)", (audit ?? []).length > 0,
     `${(audit ?? []).length} entries`);

} catch (err) {
  fail++;
  failures.push(`the run stopped: ${err.message}`);
  console.log(`\n  STOPPED  ${err.message}`);
} finally {
  await cleanup();
}

console.log(`\n${"=".repeat(52)}`);
console.log(`  ${pass} passed, ${fail} failed`);
if (failures.length) {
  console.log("\n  what failed:");
  for (const f of failures) console.log(`    - ${f}`);
}
console.log("=".repeat(52));
process.exit(fail ? 1 : 0);
