import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/session";
import { supabaseService } from "@/lib/supabase/server";
import { normalisePhone, phoneToEmail, PIN_LENGTH , pinToPassword} from "@/lib/auth/phone";

export const dynamic = "force-dynamic";

/**
 * Accounts. Admin only, and the first line of every handler says so.
 *
 * Creating an account needs the service role, which bypasses every policy.
 * That is exactly why the role check comes first and why this lives in one
 * file rather than being spread across screens.
 */

function newPin(): string {
  // Four digits, never starting with 0 so nobody loses one writing it
  // down. `crypto` rather than Math.random: these are handed out once and
  // used for two days, but a predictable PIN is a pointless thing to ship
  // when an unpredictable one costs the same line of code.
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 9000;
  return String(1000 + n);
}

export async function GET() {
  const gate = await requireRole("admin");
  if ("denied" in gate) return gate.denied;

  const supabase = supabaseService();
  if (!supabase) return NextResponse.json({ ok: false, error: "unconfigured" }, { status: 503 });

  const { data, error } = await supabase
    .from("profiles")
    .select("id, phone, full_name, role, judge_team_id, is_active")
    .order("role")
    .order("full_name");

  if (error) return NextResponse.json({ ok: false, error: "server" }, { status: 500 });
  return NextResponse.json({ ok: true, people: data });
}

export async function POST(request: Request) {
  const gate = await requireRole("admin");
  if ("denied" in gate) return gate.denied;

  const supabase = supabaseService();
  if (!supabase) return NextResponse.json({ ok: false, error: "unconfigured" }, { status: 503 });

  const body = await request.json().catch(() => null);
  const name = String(body?.name ?? "").trim();
  const phone = normalisePhone(String(body?.phone ?? ""));
  const role = String(body?.role ?? "");
  const teamId = body?.judge_team_id ? String(body.judge_team_id) : null;

  if (!name) return NextResponse.json({ ok: false, error: "name" }, { status: 400 });
  if (!phone) return NextResponse.json({ ok: false, error: "phone" }, { status: 400 });
  if (!["admin", "organiser", "judge"].includes(role)) {
    return NextResponse.json({ ok: false, error: "role" }, { status: 400 });
  }
  // Anybody may be given a team (D102); somebody whose only role is
  // judge must have one, or they can sign in and do nothing.
  if (role === "judge" && !teamId) {
    return NextResponse.json({ ok: false, error: "team" }, { status: 400 });
  }

  const pin = newPin();

  const { data: created, error: createError } = await supabase.auth.admin.createUser({
    email: phoneToEmail(phone),
    password: pinToPassword(pin),
    email_confirm: true,
    app_metadata: { role, full_name: name, phone, judge_team_id: teamId },
  });

  if (createError) {
    if (/already/i.test(createError.message)) {
      return NextResponse.json({ ok: false, error: "phone_taken" }, { status: 409 });
    }
    return NextResponse.json({ ok: false, error: "create" }, { status: 500 });
  }

  const { error: profileError } = await supabase.from("profiles").insert({
    id: created.user.id,
    phone,
    full_name: name,
    role,
    judge_team_id: teamId,
  });

  if (profileError) {
    // Undo it. An auth account with no profile can sign in but has no role,
    // and the phone number would then be taken by something unusable.
    await supabase.auth.admin.deleteUser(created.user.id);
    return NextResponse.json({ ok: false, error: "profile" }, { status: 500 });
  }

  // The only time the PIN is readable. After this it exists solely as a
  // bcrypt hash, so it can be replaced but never recovered.
  return NextResponse.json({ ok: true, pin, length: PIN_LENGTH });
}

/** Switch an account on or off. */
export async function PATCH(request: Request) {
  const gate = await requireRole("admin");
  if ("denied" in gate) return gate.denied;

  const body = await request.json().catch(() => null);
  const id = String(body?.id ?? "");
  const isActive = Boolean(body?.is_active);

  if (!id) return NextResponse.json({ ok: false, error: "id" }, { status: 400 });
  if (id === gate.user.id) {
    return NextResponse.json({ ok: false, error: "self" }, { status: 400 });
  }

  const supabase = supabaseService();
  if (!supabase) return NextResponse.json({ ok: false, error: "unconfigured" }, { status: 503 });

  const { error } = await supabase.from("profiles").update({ is_active: isActive }).eq("id", id);
  if (error) return NextResponse.json({ ok: false, error: "server" }, { status: 500 });

  // Supabase Auth knows nothing about profiles.is_active, so without this a
  // switched-off person could still ask the token endpoint for a token —
  // and the key that endpoint needs is in every browser bundle. Banning the
  // auth account is what actually stops them.
  const { error: banError } = await supabase.auth.admin.updateUserById(id, {
    ban_duration: isActive ? "none" : "876000h",   // 100 years, i.e. until switched back on
  });
  if (banError) return NextResponse.json({ ok: false, error: "ban" }, { status: 500 });

  return NextResponse.json({ ok: true });
}

/** Give someone a new PIN, and clear any lockout at the same time. */
export async function PUT(request: Request) {
  const gate = await requireRole("admin");
  if ("denied" in gate) return gate.denied;

  const body = await request.json().catch(() => null);
  const id = String(body?.id ?? "");
  if (!id) return NextResponse.json({ ok: false, error: "id" }, { status: 400 });

  const supabase = supabaseService();
  if (!supabase) return NextResponse.json({ ok: false, error: "unconfigured" }, { status: 503 });

  const { data: profile } = await supabase.from("profiles").select("phone").eq("id", id).maybeSingle();
  if (!profile) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });

  const pin = newPin();
  const { error } = await supabase.auth.admin.updateUserById(id, { password: pinToPassword(pin) });
  if (error) return NextResponse.json({ ok: false, error: "server" }, { status: 500 });

  await supabase.rpc("auth_record_success", { p_phone: profile.phone });

  return NextResponse.json({ ok: true, pin });
}
