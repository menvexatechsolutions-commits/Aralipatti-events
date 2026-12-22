import { notFound } from "next/navigation";
import type { ReactNode } from "react";

/**
 * The component gallery is a building tool: each piece shown beside the
 * others so it can be checked against the prototype artboards.
 *
 * It is not part of the app, so it is not served in production. A villager
 * opening the invitation link should never be able to wander into
 * "Design components", and leaving it reachable invites exactly that.
 */
export default function KitLayout({ children }: { children: ReactNode }) {
  if (process.env.NODE_ENV === "production") notFound();
  return <>{children}</>;
}
