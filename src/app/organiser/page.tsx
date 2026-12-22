import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { RoleHomeClient } from "./RoleHomeClient";

export const dynamic = "force-dynamic";

export default async function Page() {
  // Middleware already turned away the wrong role. This is the second lock:
  // if the matcher is ever changed and stops covering this path, the page
  // still refuses rather than quietly opening.
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "organiser") redirect("/login");

  return <RoleHomeClient name={user.name} phone={user.phone} />;
}
