import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/**
 * The app runs fully offline against localStorage until both env vars exist.
 * Set them in `.env.local` (or the Vercel project settings) to switch the
 * whole app over to the hosted database — nothing else needs changing.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(URL && ANON_KEY);
}

/**
 * Explains a broken Supabase setup, or returns null when it is fine (or when the
 * app is simply running offline). Without this check a malformed value, such as
 * a placeholder pasted into Vercel, crashes the client at startup and the app
 * sits on "Checking your session…" forever.
 */
export function describeSupabaseConfig(url: string | undefined, key: string | undefined): string | null {
  if (!url && !key) return null;
  if (!url || !key) {
    return "This site is misconfigured: set both VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then redeploy.";
  }
  if (!/^https?:\/\/[^\s"']+$/.test(url.trim())) {
    return "This site is misconfigured: VITE_SUPABASE_URL is not a valid URL. It should look like https://<project>.supabase.co. Fix it in the Vercel environment variables, then redeploy.";
  }
  return null;
}

export function supabaseConfigProblem(): string | null {
  return describeSupabaseConfig(URL, ANON_KEY);
}

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!isSupabaseConfigured()) {
    throw new Error(
      "Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.",
    );
  }
  if (!client) {
    client = createClient(URL!, ANON_KEY!, {
      // PKCE keeps the sign-in code in the query string, away from the #/route hash.
      auth: { persistSession: true, autoRefreshToken: true, flowType: "pkce" },
    });
  }
  return client;
}
