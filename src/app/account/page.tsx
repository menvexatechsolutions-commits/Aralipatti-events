import { redirect } from "next/navigation";
import { supabaseSSR } from "@/lib/supabase/server";
import { AccountView } from "./AccountView";

export const dynamic = "force-dynamic";

/**
 * The shared profile page, reachable from any role's home. Batch 1.4 moved
 * the landing screens to /admin, /organiser and /judge; this stayed as the
 * one place to see who you are signed in as and to sign out.
 *
 * Name and role come from `app_metadata`, which only the service role can
 * write. `user_metadata` would have been easier and would also have let any
 * signed-in judge make themselves an admin with one line in the console.
 */
export default async function AccountPage() {
  const supabase = await supabaseSSR();
  if (!supabase) redirect("/login");

  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) redirect("/login");

  const meta = (user.app_metadata ?? {}) as { role?: string; full_name?: string; phone?: string };

  return (
    <AccountView
      name={meta.full_name ?? "—"}
      phone={meta.phone ?? user.email?.split("@")[0] ?? "—"}
      role={meta.role ?? "—"}
    />
  );
}
