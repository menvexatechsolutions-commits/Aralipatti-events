import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { supabaseSSR } from "@/lib/supabase/server";
import { HousesScreen } from "./HousesScreen";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") redirect("/login");

  const supabase = await supabaseSSR();
  const { data } = (await supabase
    ?.from("houses")
    .select("id, house_no, owner_name, owner_name_ta, street, owner_phone, status")
    .order("house_no", { nullsFirst: false }).order("owner_name")) ?? { data: [] };

  return <HousesScreen houses={data ?? []} />;
}
