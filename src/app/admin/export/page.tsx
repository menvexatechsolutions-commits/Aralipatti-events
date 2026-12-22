import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { supabaseSSR } from "@/lib/supabase/server";
import ExportScreen, { type Change } from "./ExportScreen";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/");

  const supabase = await supabaseSSR();

  // The change log, newest first. Only the kinds a person would want to
  // answer for: a result corrected, a permission handed over, a role
  // changed. Not every row the triggers write.
  const { data } = (await supabase
    ?.from("audit_log")
    .select("id, entity, action, actor_id, reason, at, before, after")
    .in("entity", ["results", "competition_helpers", "profiles", "competitions"])
    .order("at", { ascending: false })
    .limit(200)) ?? { data: [] };

  const actorIds = [...new Set((data ?? []).map((r) => r.actor_id).filter(Boolean))] as string[];

  const { data: people } = actorIds.length
    ? (await supabase?.from("profiles").select("id, full_name").in("id", actorIds)) ?? { data: [] }
    : { data: [] };

  const nameById = new Map((people ?? []).map((p) => [p.id as string, p.full_name as string]));

  const changes: Change[] = (data ?? []).map((r) => ({
    id: String(r.id),
    entity: r.entity as string,
    action: r.action as string,
    who: r.actor_id ? nameById.get(r.actor_id as string) ?? "—" : "—",
    reason: (r.reason as string | null) ?? null,
    at: r.at as string,
    what:
      ((r.after as Record<string, unknown> | null)?.free_text_name as string) ??
      ((r.before as Record<string, unknown> | null)?.free_text_name as string) ??
      ((r.after as Record<string, unknown> | null)?.name_en as string) ??
      ((r.after as Record<string, unknown> | null)?.full_name as string) ??
      null,
  }));

  return <ExportScreen changes={changes} />;
}
