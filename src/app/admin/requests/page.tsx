import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { supabaseSSR } from "@/lib/supabase/server";
import { getActiveEventId } from "@/lib/db/competitions";
import RequestsScreen from "./RequestsScreen";

export const dynamic = "force-dynamic";

export type AccessRequest = {
  id: string;
  full_name: string;
  phone: string;
  wants: "organiser" | "judge";
  note: string | null;
  status: "pending" | "approved" | "declined";
  created_at: string;
};

export default async function Page() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/");

  const supabase = await supabaseSSR();
  if (!supabase) return <RequestsScreen requests={[]} teams={[]} />;

  const eventId = await getActiveEventId();

  const [{ data: requests }, { data: teams }] = await Promise.all([
    supabase
      .from("access_requests")
      .select("id, full_name, phone, wants, note, status, created_at")
      .order("status")
      .order("created_at", { ascending: false }),
    eventId
      ? supabase.from("judge_teams").select("id, name").eq("event_id", eventId).order("name")
      : Promise.resolve({ data: [] }),
  ]);

  return (
    <RequestsScreen
      requests={(requests ?? []) as AccessRequest[]}
      teams={(teams ?? []) as { id: string; name: string }[]}
    />
  );
}
