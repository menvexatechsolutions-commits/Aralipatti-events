"use client";

import { createBrowserClient } from "@supabase/ssr";

/**
 * Browser client. Reads the session from cookies the server set, so a judge
 * who closes the browser and comes back is still signed in.
 */
export function supabaseBrowser() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
