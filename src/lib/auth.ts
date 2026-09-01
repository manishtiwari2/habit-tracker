import { create } from "zustand";
import type { UserId } from "./types";
import { getSupabase, isSupabaseConfigured } from "./supabaseClient";

export const USER_CREDENTIALS: Record<string, { userId: UserId; dob: string }> = {
  "manishtiwari2578@gmail.com": { userId: "manish", dob: "24012006" },
  "anuradhatiwari2401@gmail.com": { userId: "anuradha", dob: "30062006" },
};

export function getUserIdByEmail(email: string): UserId | null {
  const normalized = email.trim().toLowerCase();
  return USER_CREDENTIALS[normalized]?.userId ?? null;
}

const AUTH_STORAGE_KEY = "habit-os:auth-email";

export type AuthStatus =
  | "loading"
  | "signed-out"
  | "unprovisioned"
  | "signed-in";

interface AuthState {
  status: AuthStatus;
  userId: UserId | null;
  email: string | null;
  error: string | null;

  init: () => Promise<void>;
  signIn: (email: string, password?: string) => Promise<void>;
  signOut: () => Promise<void>;
}

async function resolveAppUser(authId: string, email?: string): Promise<UserId | null> {
  if (email) {
    const directUser = getUserIdByEmail(email);
    if (directUser) return directUser;
  }

  const { data, error } = await getSupabase()
    .from("app_users")
    .select("id")
    .eq("auth_id", authId)
    .maybeSingle();

  if (error || !data) return null;
  return data.id as UserId;
}

export const useAuth = create<AuthState>((set) => ({
  status: "loading",
  userId: null,
  email: null,
  error: null,

  async init() {
    if (!isSupabaseConfigured()) {
      try {
        const savedEmail = localStorage.getItem(AUTH_STORAGE_KEY);
        if (savedEmail) {
          const userId = getUserIdByEmail(savedEmail);
          if (userId) {
            set({ status: "signed-in", userId, email: savedEmail, error: null });
            return;
          }
        }
      } catch {
        /* storage blocked */
      }
      set({ status: "signed-out", userId: null, email: null, error: null });
      return;
    }

    const sb = getSupabase();

    const apply = async (session: { user: { id: string; email?: string } } | null) => {
      if (!session) {
        set({ status: "signed-out", userId: null, email: null });
        return;
      }

      if (session.user.email) {
        const check = getUserIdByEmail(session.user.email);
        if (!check) {
          await sb.auth.signOut();
          set({
            status: "signed-out",
            userId: null,
            email: null,
            error: "Access denied.",
          });
          return;
        }
      }

      const userId = await resolveAppUser(session.user.id, session.user.email);
      set({
        status: userId ? "signed-in" : "unprovisioned",
        userId,
        email: session.user.email ?? null,
      });
    };

    const { data } = await sb.auth.getSession();
    await apply(data.session);

    sb.auth.onAuthStateChange((_event, session) => {
      void apply(session);
    });
  },

  async signIn(email, password) {
    set({ error: null });
    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = (password || "").trim();
    const cred = USER_CREDENTIALS[cleanEmail];

    if (!cred || cred.dob !== cleanPassword) {
      set({ error: "Invalid email or password." });
      return;
    }

    if (!isSupabaseConfigured()) {
      try {
        localStorage.setItem(AUTH_STORAGE_KEY, cleanEmail);
      } catch {
        /* local storage disabled */
      }
      set({
        status: "signed-in",
        userId: cred.userId,
        email: cleanEmail,
        error: null,
      });
      return;
    }

    const sb = getSupabase();
    const { data, error } = await sb.auth.signInWithPassword({
      email: cleanEmail,
      password: cleanPassword,
    });

    if (error) {
      set({ error: error.message });
      return;
    }
    const resolvedId = data.user ? await resolveAppUser(data.user.id, cleanEmail) : cred.userId;
    set({
      status: resolvedId ? "signed-in" : "unprovisioned",
      userId: resolvedId ?? cred.userId,
      email: data.user?.email ?? cleanEmail,
    });
  },

  async signOut() {
    if (isSupabaseConfigured()) {
      try {
        await getSupabase().auth.signOut();
      } catch {
        /* ignore signout network error */
      }
    }
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      /* ignore */
    }
    set({ status: "signed-out", userId: null, email: null, error: null });
  },
}));
