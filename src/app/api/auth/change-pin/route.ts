import { NextResponse } from "next/server";
import { supabaseAnon, supabaseService } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth/session";
import { phoneToEmail, isValidPin, pinToPassword, normalisePhone } from "@/lib/auth/phone";

export const dynamic = "force-dynamic";

/**
 * Change your own PIN.
 *
 * Until now a forgotten or shared PIN meant a phone call to the admin on
 * the one morning they have least time. This is the screen that removes
 * that call, and an account page with nothing on it but a name was the
 * right place for it.
 *
 * Three rules hold it together:
 *
 *  - It acts on the signed-in user and never on a phone number in the
 *    body. Taking the number from the caller would let any signed-in
 *    judge change the admin's PIN.
 *  - The current PIN is required. Without it, a phone left unlocked on a
 *    bench is a way to lock its owner out of their own account.
 *  - Checking that current PIN goes through the same lockout as the
 *    sign-in screen. A verify step that did not count failures would be
 *    a way to try PINs all afternoon from inside a judge's session.
 *
 * Verification uses a cookie-less client on purpose: signing in on the
 * request's own client would rewrite the session cookies as a side
 * effect of a check that is allowed to fail.
 */

type Body = { currentPin?: unknown; newPin?: unknown };

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "signed_out" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as Body | null;
  const currentPin = String(body?.currentPin ?? "");
  const newPin = String(body?.newPin ?? "");

  if (!isValidPin(newPin)) {
    return NextResponse.json({ ok: false, error: "bad_new" }, { status: 400 });
  }
  if (currentPin === newPin) {
    return NextResponse.json({ ok: false, error: "same" }, { status: 400 });
  }
  // A malformed current PIN is not counted as a failure, for the same
  // reason a typo in the phone box is not on the sign-in screen.
  if (!isValidPin(currentPin)) {
    return NextResponse.json({ ok: false, error: "wrong_current" }, { status: 401 });
  }

  const phone = normalisePhone(user.phone);
  const service = supabaseService();
  const anon = supabaseAnon();
  if (!service || !anon || !phone) {
    return NextResponse.json({ ok: false, error: "unconfigured" }, { status: 503 });
  }

  const { data: rows } = await service.rpc("auth_signin_check", { p_phone: phone });
  const account = Array.isArray(rows) ? rows[0] : rows;
  if (account?.locked_until) {
    const until = new Date(account.locked_until as string);
    const minutes = Math.max(1, Math.ceil((until.getTime() - Date.now()) / 60000));
    return NextResponse.json({ ok: false, error: "locked", minutes }, { status: 423 });
  }

  const { error: wrong } = await anon.auth.signInWithPassword({
    email: phoneToEmail(phone),
    password: pinToPassword(currentPin),
  });
  if (wrong) {
    await service.rpc("auth_record_failure", { p_phone: phone });
    return NextResponse.json({ ok: false, error: "wrong_current" }, { status: 401 });
  }
  await anon.auth.signOut();
  await service.rpc("auth_record_success", { p_phone: phone });

  const { error: failed } = await service.auth.admin.updateUserById(user.id, {
    password: pinToPassword(newPin),
  });
  if (failed) return NextResponse.json({ ok: false, error: "server" }, { status: 500 });

  return NextResponse.json({ ok: true });
}
