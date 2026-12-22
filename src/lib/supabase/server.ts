import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

function env() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && anon ? { url, anon } : null;
}

/**
 * Anon client with no session attached. For things that are the same for
 * everybody, such as the health check. Row-level security still applies.
 */
export function supabaseAnon(): SupabaseClient | null {
  const e = env();
  if (!e) return null;
  return createClient(e.url, e.anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Anon client carrying the signed-in user's session from cookies. This is
 * the one almost everything should use: the database sees a real auth.uid()
 * and the row-level policies in batch 1.5 decide what comes back.
 */
export async function supabaseSSR() {
  const e = env();
  if (!e) return null;
  const store = await cookies();

  return createServerClient(e.url, e.anon, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (toSet) => {
        try {
          toSet.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Server Components may not set cookies. The middleware refreshes
          // the session instead, so this is safe to ignore here.
        }
      },
    },
  });
}

/**
 * Service role client. **Bypasses every row-level policy**, so it is not a
 * convenience: using it by mistake would silently undo the judge isolation
 * the whole design rests on.
 *
 * Allowed only where the server must act as nobody in particular:
 * recording a failed sign-in, and creating accounts. Never on a path that
 * returns data to a browser, and never imported into a client component.
 */
export function supabaseService(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
