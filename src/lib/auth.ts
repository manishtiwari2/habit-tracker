import { create } from "zustand";
import type { UserId } from "./types";
import { getSupabase, isSupabaseConfigured } from "./supabaseClient";

/**
 * Authentication, used only when Supabase is configured.
 *
 * Without the env vars the app runs on localStorage with no sign-in at all —
 * see `App.tsx`. With them, every read and write is gated by the row-level
 * security policies in `supabase/schema.sql`, which key off the signed-in
 * account, so the app must know who you are before it loads anything.
 */

export type AuthStatus =
  | "loading"
  | "signed-out"
  /** Signed in, but this account has no row in `app_users`. */
  | "unprovisioned"
  | "signed-in";

interface AuthState {
  status: AuthStatus;
  userId: UserId | null;
  email: string | null;
  error: string | null;

  init: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

/** Map the Supabase auth account to one of the two app users. */
async function resolveAppUser(authId: string): Promise<UserId | null> {
  const { data, error } = await getSupabase()
    .from("app_users")
    .select("id")
    .eq("auth_id", authId)
    .maybeSingle();

  if (error || !data) return null;
  return data.id as UserId;
}

export const useAuth = create<AuthState>((set) => ({
  status: isSupabaseConfigured() ? "loading" : "signed-in",
  userId: null,
  email: null,
  error: null,

  async init() {
    if (!isSupabaseConfigured()) return;
    const sb = getSupabase();

    const apply = async (session: { user: { id: string; email?: string } } | null) => {
      if (!session) {
        set({ status: "signed-out", userId: null, email: null });
        return;
      }
      const userId = await resolveAppUser(session.user.id);
      set({
        status: userId ? "signed-in" : "unprovisioned",
        userId,
        email: session.user.email ?? null,
      });
    };

    const { data } = await sb.auth.getSession();
    await apply(data.session);

    // Keeps the app honest if the session expires or is signed out elsewhere.
    sb.auth.onAuthStateChange((_event, session) => {
      void apply(session);
    });
  },

  async signIn(email, password) {
    set({ error: null });
    const { data, error } = await getSupabase().auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      set({ error: error.message });
      return;
    }
    const userId = data.user ? await resolveAppUser(data.user.id) : null;
    set({
      status: userId ? "signed-in" : "unprovisioned",
      userId,
      email: data.user?.email ?? null,
    });
  },

  async signOut() {
    await getSupabase().auth.signOut();
    set({ status: "signed-out", userId: null, email: null, error: null });
  },
}));
