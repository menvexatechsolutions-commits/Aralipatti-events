import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { supabaseSSR } from "@/lib/supabase/server";
import { getDonations, getDonationTotal } from "@/lib/db/donations";
import { DonorsScreen } from "./DonorsScreen";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/login");

  const supabase = await supabaseSSR();
  const { data: setting } = supabase
    ? await supabase.from("settings").select("value").eq("key", "donors_public").maybeSingle()
    : { data: null };

  const [donations, totals] = await Promise.all([getDonations(), getDonationTotal()]);

  return (
    <DonorsScreen
      donations={donations}
      count={totals.count}
      total={totals.total}
      isPublic={setting?.value === true}
    />
  );
}
