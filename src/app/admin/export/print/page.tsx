import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getPrizeList } from "@/lib/db/export";
import PrintView from "./PrintView";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/");

  // Both languages are fetched, because the page offers both and the
  // person reading names aloud at the prize-giving will want Tamil.
  const [ta, en] = await Promise.all([getPrizeList("ta"), getPrizeList("en")]);
  return <PrintView ta={ta} en={en} />;
}
