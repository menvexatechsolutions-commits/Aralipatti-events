import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { supabaseSSR } from "@/lib/supabase/server";
import { getCategories } from "@/lib/db/competitions";
import { OrganiserHome } from "./OrganiserHome";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "organiser") redirect(user.role === "admin" ? "/admin" : "/login");

  const supabase = await supabaseSSR();

  // Row-level security already limits this to competitions that are theirs,
  // but the filter is written out anyway: a policy is the fence, not the
  // instruction.
  const { data: competitions } = (await supabase
    ?.from("competitions")
    .select("id, category_id, name_ta, name_en, type, max_prize_places, big_prize_places, participation_gift, status")
    .eq("organiser_id", user.id)
    .order("name_en")) ?? { data: [] };

  const ids = (competitions ?? []).map((c) => c.id);
  const { data: results } = ids.length
    ? (await supabase?.from("results").select("competition_id, status").in("competition_id", ids)) ?? { data: [] }
    : { data: [] };

  const categories = await getCategories();

  return (
    <OrganiserHome
      name={user.name}
      competitions={competitions ?? []}
      categories={categories}
      results={results ?? []}
    />
  );
}
