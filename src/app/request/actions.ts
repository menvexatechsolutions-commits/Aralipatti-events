"use server";

import { supabaseAnon, supabaseService } from "@/lib/supabase/server";
import { isValidPin, normalisePhone, phoneToEmail, pinToPassword } from "@/lib/auth/phone";

type Fail = "name" | "phone" | "pin" | "wants" | "full" | "server";

/**
 * Asking for an account, from the public page.
 *
 * Deliberately not Supabase's own sign-up: that makes a working account
 * the moment a form is filled. Here the account is made with no profile
 * row against it, which on this database means it can do nothing at all
 * - proved by nineteen checks, not asserted. The admin's approval is
 * what inserts the profile and turns it into an account that works.
 *
 * The PIN the person chooses is never written down (D86). It goes
 * straight to Supabase, which hashes it, and exists in readable form
 * nowhere - not in the request row, not in the audit log, not in an
 * admin's screen. That is why they are asked for it now rather than
 * being read one out over a noisy ground later.
 */
export async function requestAccess(input: {
  name: string;
  phone: string;
  pin: string;
  wants: "organiser" | "judge";
  note: string;
}): Promise<{ ok: true } | { error: Fail }> {
  const anon = supabaseAnon();
  const service = supabaseService();
  if (!anon || !service) return { error: "server" };

  // Checked here as well as in the database, so the person is told
  // which field is wrong before an account is attempted.
  const phone = normalisePhone(input.phone);
  if (!phone) return { error: "phone" };
  if (!isValidPin(input.pin)) return { error: "pin" };

  const { data, error } = await anon.rpc("request_access", {
    p_name: input.name,
    p_phone: input.phone,
    p_wants: input.wants,
    p_note: input.note,
  });

  if (error) return { error: "server" };

  const answer = String(data ?? "");

  // A number already known is told the same thing as any other, and
  // nothing is written for it. Telling a stranger whether a number has
  // an account here is a small leak with no purpose.
  if (answer === "sent") return { ok: true };
  if (!answer.startsWith("sent:")) return { error: (answer as Fail) ?? "server" };

  const requestId = answer.slice(5);

  const { data: created, error: createError } = await service.auth.admin.createUser({
    email: phoneToEmail(phone),
    password: pinToPassword(input.pin),
    email_confirm: true,                 // the app never sends an email (D68)
    app_metadata: { requested: input.wants, phone },
  });

  if (createError || !created?.user) {
    // The request would otherwise sit there forever with nothing behind
    // it, and block that number from asking again.
    await service.rpc("abandon_request", { p_id: requestId });
    return { error: "server" };
  }

  const { error: attachError } = await service.rpc("attach_request_account", {
    p_id: requestId,
    p_user: created.user.id,
  });

  if (attachError) {
    await service.auth.admin.deleteUser(created.user.id);
    await service.rpc("abandon_request", { p_id: requestId });
    return { error: "server" };
  }

  return { ok: true };
}
