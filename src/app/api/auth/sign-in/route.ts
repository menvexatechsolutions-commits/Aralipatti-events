import { NextResponse } from "next/server";
import { supabaseSSR, supabaseService } from "@/lib/supabase/server";
import { normalisePhone, phoneToEmail, isValidPin, pinToPassword } from "@/lib/auth/phone";

export const dynamic = "force-dynamic";

/**
 * Sign-in happens here, on the server, and never straight from the browser.
 *
 * That is the whole point of the route: the lockout is only real if the
 * browser cannot skip it. A page calling supabase.auth.signInWithPassword()
 * itself could try PINs all afternoon and nothing would ever count them.
 *
 * "Wrong phone number" and "wrong PIN" deliberately give the same message.
 * Separate messages would let anyone with the public link discover which
 * villagers hold accounts.
 */

type Body = { phone?: unknown; pin?: unknown };

function wrong() {
  return NextResponse.json({ ok: false, error: "invalid_credentials" }, { status: 401 });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Body | null;
  const phone = normalisePhone(String(body?.phone ?? ""));
  const pin = String(body?.pin ?? "");

  // Malformed input gets the same answer as a wrong PIN, and is not counted:
  // a typo in the phone box should never push anyone towards a lockout.
  if (!phone || !isValidPin(pin)) return wrong();

  const service = supabaseService();
  const supabase = await supabaseSSR();
  if (!service || !supabase) {
    return NextResponse.json({ ok: false, error: "unconfigured" }, { status: 503 });
  }

  // 1. Locked out? Checked before the PIN, or the lockout would not hold.
  const { data: rows, error: checkError } = await service.rpc("auth_signin_check", {
    p_phone: phone,
  });
  if (checkError) {
    return NextResponse.json({ ok: false, error: "server" }, { status: 500 });
  }
  const account = Array.isArray(rows) ? rows[0] : rows;

  if (account?.locked_until) {
    const until = new Date(account.locked_until as string);
    const minutes = Math.max(1, Math.ceil((until.getTime() - Date.now()) / 60000));
    return NextResponse.json(
      { ok: false, error: "locked", minutes, until: until.toISOString() },
      { status: 423 },
    );
  }

  // 2. The PIN itself. Supabase compares it against the bcrypt hash in
  //    auth.users; we never see or store the digits.
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: phoneToEmail(phone),
    password: pinToPassword(pin),
  });

  if (signInError) {
    const { data: lockedUntil } = await service.rpc("auth_record_failure", { p_phone: phone });
    if (lockedUntil) {
      const until = new Date(lockedUntil as string);
      const minutes = Math.max(1, Math.ceil((until.getTime() - Date.now()) / 60000));
      return NextResponse.json(
        { ok: false, error: "locked", minutes, until: until.toISOString() },
        { status: 423 },
      );
    }
    return wrong();
  }

  // 3. Signed in. Two things can still be wrong, and both are told plainly,
  //    because only the real owner of the PIN ever reads them.
  if (!account) {
    // An auth account with no profile row has no role, so it must not
    // hold a session. It never did - but it was turned away with a
    // message about the server, which tells somebody waiting on an
    // admin nothing at all.
    //
    // Since D86 this is the ordinary state of a request still waiting:
    // the account exists so the PIN they chose never has to be written
    // down, and the profile is what approval adds. So say which it is.
    // Safe to say plainly, for the same reason the disabled message is:
    // they got this far by typing the right PIN, so they are the owner.
    await supabase.auth.signOut();

    const { data: asked } = await service
      .from("access_requests")
      .select("status")
      .eq("phone", phone)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const error =
      asked?.status === "pending" ? "awaiting_approval"
      : asked?.status === "declined" ? "request_declined"
      : "no_profile";

    return NextResponse.json({ ok: false, error }, { status: 403 });
  }

  if (account.is_active === false) {
    await supabase.auth.signOut();
    return NextResponse.json({ ok: false, error: "disabled" }, { status: 403 });
  }

  await service.rpc("auth_record_success", { p_phone: phone });

  return NextResponse.json({ ok: true, role: account.role });
}
