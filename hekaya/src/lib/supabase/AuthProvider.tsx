"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { createClient } from "@/lib/supabase/client";
import { HOURLY, registerFreshness } from "@/lib/freshness";
import "@/lib/supabase/userSwitch";
import { isAuthSessionMissingError, type User } from "@supabase/supabase-js";

export type Profile = {
  id: string;
  fullName: string | null;
  phone: string | null;
  isAdmin: boolean;
};

export type AuthValue = {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  /** The profile could not be read and none was loaded before; `profile` is unknown, not missing. */
  profileFailed: boolean;
  /** Read the signed-in user's profile again. */
  reloadProfile: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (
    email: string,
    password: string,
    fullName: string,
  ) => Promise<string | null>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

/**
 * App-wide auth state, backed by Supabase. A single instance lives at the root
 * (see Providers), so there is one `onAuthStateChange` subscription for the
 * whole app — every `useAuth()` reads from this shared context.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileFailed, setProfileFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  // For the hourly re-read and failed reads: whose profile it is, what was read, and when.
  const currentUser = useRef<User | null>(null);
  const profileRef = useRef<Profile | null>(null);
  const profileLoadedAt = useRef<number | null>(null);

  const loadProfile = useCallback(async (u: User | null) => {
    currentUser.current = u;
    if (!u) {
      profileLoadedAt.current = null;
      profileRef.current = null;
      setUser(null);
      setProfile(null);
      setProfileFailed(false);
      setLoading(false);
      return;
    }
    // Keep the user signed in even if the profile read fails/hangs — never let
    // a stalled query leave the whole app stuck on `loading`. The same user
    // keeps the same object, so effects keyed on `user` do not re-run.
    setUser((prev) => (prev?.id === u.id ? prev : u));
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, phone, is_admin")
        .eq("id", u.id)
        .maybeSingle();
      if (error) throw error;
      const next = data
        ? { id: data.id, fullName: data.full_name, phone: data.phone, isAdmin: data.is_admin }
        : null;
      profileLoadedAt.current = Date.now();
      profileRef.current = next;
      setProfile(next);
      setProfileFailed(false);
    } catch {
      // A failed read keeps this user's profile. With none read yet, the
      // profile is unknown: a missing row is only ever a successful empty read.
      if (profileRef.current?.id !== u.id) {
        profileRef.current = null;
        setProfile(null);
        setProfileFailed(true);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const reloadProfile = useCallback(() => loadProfile(currentUser.current), [loadProfile]);

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    // Watchdog: the whole tab shares ONE Supabase auth lock. If a token refresh
    // wedges it, the profiles query can hang and `loading` would stay
    // true forever — every gate that waits on it (the account and admin pages)
    // then spins with no escape. Force `loading` off after 8s so those pages
    // fall back to their signed-out view instead of an infinite spinner; if
    // auth resolves later, onAuthStateChange still updates the state normally.
    const watchdog = setTimeout(() => {
      if (active) setLoading(false);
    }, 8000);

    // INITIAL_SESSION gives the starting user from storage, with no network call.
    // Later events either keep the same user (token refresh, tab return) or
    // change it, which reloads the page (userSwitch.ts); neither re-reads here.
    // loadProfile is deferred: Supabase calls inside this callback deadlock.
    let started = false;
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active || started) return;
      started = true;
      setTimeout(() => {
        if (active) void loadProfile(session?.user ?? null);
      }, 0);
    });

    // D4: one check with the auth server per page load, after the page has
    // loaded. Passing the token skips the auth lock, so no query waits on it.
    // A revoked session or a deleted account signs out here.
    const verify = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!active || !session) return;
      const { error } = await supabase.auth.getUser(session.access_token);
      if (active && error && (isAuthSessionMissingError(error) || error.code === "user_not_found")) {
        await supabase.auth.signOut({ scope: "local" });
      }
    };
    const runVerify = () => void verify().catch(() => {});
    if (document.readyState === "complete") runVerify();
    else window.addEventListener("load", runVerify, { once: true });

    const unregister = registerFreshness(
      {
        key: "profile",
        loadedAt: () => profileLoadedAt.current,
        refresh: async () => {
          if (currentUser.current) await loadProfile(currentUser.current);
        },
      },
      HOURLY,
    );

    return () => {
      active = false;
      clearTimeout(watchdog);
      sub.subscription.unsubscribe();
      window.removeEventListener("load", runVerify);
      unregister();
    };
  }, [loadProfile]);

  const signIn = useCallback(async (email: string, password: string) => {
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return error?.message ?? null;
  }, []);

  const signUp = useCallback(
    async (email: string, password: string, fullName: string) => {
      const supabase = createClient();
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName } },
      });
      return error?.message ?? null;
    },
    [],
  );

  const signOut = useCallback(async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        profileFailed,
        reloadProfile,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

/** Read the shared auth state. Must be used under <AuthProvider>. */
export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within <AuthProvider>");
  }
  return ctx;
}
