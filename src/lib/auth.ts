import { create } from "zustand";
import type { Level, UserId } from "./types";
import { getSupabase, isSupabaseConfigured, supabaseConfigProblem } from "./supabaseClient";
import { getRepository } from "./repository";
import { makeUser, nameFromEmail } from "./utils";

/**
 * Project 30 uses open signup: anyone can create an account with an email and
 * password. In hosted mode a database trigger provisions a `profiles` row the
 * moment the auth user is created (see supabase/schema.sql); we still verify
 * and back-fill it here so a missing row never strands a participant.
 *
 * Without a backend the app runs as a single-device demo: signing in mints a
 * local profile derived from the email and persists it to the local store.
 */

const AUTH_STORAGE_KEY = "habit-os:auth";

export type AuthStatus = "loading" | "signed-out" | "signed-in";

interface StoredLocalAuth {
  id: UserId;
  email: string;
  name: string;
  level: Level;
}

interface AuthState {
  status: AuthStatus;
  userId: UserId | null;
  email: string | null;
  error: string | null;
  /** Non-error notice, e.g. "check your email to confirm". */
  notice: string | null;
  /** True for an account that never picked a level (Google sign-in). */
  needsLevel: boolean;

  init: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string, level: Level) => Promise<void>;
  /** Redirects to Google. The session is picked up when Google sends you back. */
  signInWithGoogle: () => Promise<void>;
  /** Remembers the level a Google user picked, so they are not asked again. */
  chooseLevel: (level: Level) => Promise<void>;
  signOut: () => Promise<void>;
}

function localIdFromEmail(email: string): UserId {
  return `local-${email.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
}

function readStoredLocal(): StoredLocalAuth | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredLocalAuth) : null;
  } catch {
    return null;
  }
}

function writeStoredLocal(value: StoredLocalAuth) {
  try {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(value));
  } catch {
    /* storage blocked */
  }
}

/** How long to wait for a saved session before giving up and asking for a sign-in. */
const SESSION_TIMEOUT_MS = 8000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out after ${ms} ms`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

export const useAuth = create<AuthState>((set) => ({
  status: "loading",
  userId: null,
  email: null,
  error: null,
  notice: null,
  needsLevel: false,

  async init() {
    if (!isSupabaseConfigured()) {
      const stored = readStoredLocal();
      if (stored) {
        // Only back-fill a genuinely missing profile — upserting here would
        // reset the role and buddy an admin may have set for this demo user.
        const existing = await getRepository().load();
        if (!existing.users.some((u) => u.id === stored.id)) {
          await getRepository().upsertProfile(
            makeUser({ id: stored.id, name: stored.name, email: stored.email, level: stored.level }),
          );
        }
        set({ status: "signed-in", userId: stored.id, email: stored.email, error: null, notice: null });
        return;
      }
      set({ status: "signed-out", userId: null, email: null, error: null, notice: null });
      return;
    }

    const configProblem = supabaseConfigProblem();
    if (configProblem) {
      set({ status: "signed-out", userId: null, email: null, error: configProblem, notice: null });
      return;
    }

    const sb = getSupabase();

    const apply = async (
      session: { user: { id: string; email?: string; user_metadata?: { level?: unknown } } } | null,
    ) => {
      if (!session) {
        set({ status: "signed-out", userId: null, email: null, needsLevel: false });
        return;
      }
      const email = session.user.email ?? "";
      await ensureHostedProfile(session.user.id, email);
      set({
        status: "signed-in",
        userId: session.user.id,
        email,
        error: null,
        notice: null,
        needsLevel: !session.user.user_metadata?.level,
      });
    };

    // Listen first, so a session that arrives late (for example once another
    // tab releases the auth lock) still signs you in. The callback is not
    // awaited on purpose: supabase-js holds a lock while callbacks run.
    sb.auth.onAuthStateChange((_event, session) => {
      apply(session).catch((err) => console.error("Auth state change failed", err));
    });

    // Restoring a saved session talks to the network. If it throws or stalls,
    // show the sign-in page instead of an endless "Checking your session…".
    try {
      const { data } = await withTimeout(sb.auth.getSession(), SESSION_TIMEOUT_MS);
      await withTimeout(apply(data.session), SESSION_TIMEOUT_MS);
    } catch (err) {
      console.error("Could not restore the saved session", err);
      set({
        status: "signed-out",
        userId: null,
        email: null,
        error: null,
        notice: "We couldn't restore your session. Please sign in again.",
      });
    }
  },

  async signIn(email, password) {
    set({ error: null, notice: null });
    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = (password || "").trim();

    if (!isSupabaseConfigured()) {
      const id = localIdFromEmail(cleanEmail);
      const name = nameFromEmail(cleanEmail);
      await getRepository().upsertProfile(makeUser({ id, name, email: cleanEmail }));
      writeStoredLocal({ id, email: cleanEmail, name, level: "starter" });
      set({ status: "signed-in", userId: id, email: cleanEmail });
      return;
    }

    const configProblem = supabaseConfigProblem();
    if (configProblem) {
      set({ error: configProblem });
      return;
    }

    const sb = getSupabase();
    const { data, error } = await sb.auth.signInWithPassword({ email: cleanEmail, password: cleanPassword });
    if (error) {
      set({ error: error.message });
      return;
    }
    const id = data.user.id;
    const em = data.user.email ?? cleanEmail;
    await ensureHostedProfile(id, em);
    set({ status: "signed-in", userId: id, email: em });
  },

  async signUp(email, password, name, level) {
    set({ error: null, notice: null });
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim() || nameFromEmail(cleanEmail);

    if (!isSupabaseConfigured()) {
      const id = localIdFromEmail(cleanEmail);
      await getRepository().upsertProfile(
        makeUser({ id, name: cleanName, email: cleanEmail, level }),
      );
      writeStoredLocal({ id, email: cleanEmail, name: cleanName, level });
      set({ status: "signed-in", userId: id, email: cleanEmail });
      return;
    }

    const configProblem = supabaseConfigProblem();
    if (configProblem) {
      set({ error: configProblem });
      return;
    }

    const sb = getSupabase();
    const { data, error } = await sb.auth.signUp({
      email: cleanEmail,
      password,
      options: { data: { display_name: cleanName, level } },
    });
    if (error) {
      set({ error: error.message });
      return;
    }

    // Email confirmation on: no session yet, so wait for the click-through.
    if (!data.session) {
      set({
        status: "signed-out",
        userId: null,
        email: cleanEmail,
        notice: "Account created. Check your email to confirm, then sign in.",
      });
      return;
    }

    const id = data.session.user.id;
    await ensureHostedProfile(id, cleanEmail, { name: cleanName, level });
    set({ status: "signed-in", userId: id, email: cleanEmail });
  },

  async signInWithGoogle() {
    set({ error: null, notice: null });

    if (!isSupabaseConfigured()) {
      set({ error: "Google sign-in needs the online database, so it is not available in offline demo mode." });
      return;
    }
    const configProblem = supabaseConfigProblem();
    if (configProblem) {
      set({ error: configProblem });
      return;
    }

    const { error } = await getSupabase().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (error) {
      set({
        error: /not enabled|unsupported provider/i.test(error.message)
          ? "Google sign-in is not switched on yet. Please use email for now."
          : error.message,
      });
    }
  },

  async chooseLevel(level) {
    if (isSupabaseConfigured() && !supabaseConfigProblem()) {
      const { error } = await getSupabase().auth.updateUser({ data: { level } });
      if (error) {
        set({ error: error.message });
        return;
      }
    }
    set({ needsLevel: false, error: null });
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
    set({ status: "signed-out", userId: null, email: null, error: null, notice: null });
  },
}));

/**
 * Guarantee a `profiles` row exists for the signed-in auth user and apply any
 * first-run details (display name, level). Safe to call on every session
 * change — it only inserts when the row is genuinely missing.
 */
async function ensureHostedProfile(
  id: UserId,
  email: string,
  patch?: { name?: string; level?: Level },
): Promise<void> {
  const sb = getSupabase();
  const { data } = await sb.from("profiles").select("id").eq("id", id).maybeSingle();

  if (!data) {
    await sb.from("profiles").insert({
      id,
      email,
      display_name: patch?.name ?? nameFromEmail(email),
      level: patch?.level ?? "starter",
    });
    return;
  }

  if (patch) {
    const payload: { display_name?: string; level?: Level } = {};
    if (patch.name) payload.display_name = patch.name;
    if (patch.level) payload.level = patch.level;
    if (Object.keys(payload).length > 0) {
      await sb.from("profiles").update(payload).eq("id", id);
    }
  }
}
