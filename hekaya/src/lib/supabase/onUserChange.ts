"use client";

import { createClient } from "@/lib/supabase/client";

/**
 * Calls `fn` with the new user id (null when signed out) when the signed-in
 * user changes: a sign-in, a sign-out or a switch, in this tab or another.
 * The first event only records who is signed in; token refreshes and returns
 * to the tab carry the same id and are ignored.
 */
export function onUserChange(fn: (userId: string | null) => void): void {
  let current: string | null | undefined;
  createClient().auth.onAuthStateChange((_event, session) => {
    const next = session?.user?.id ?? null;
    if (current === undefined) {
      current = next;
      return;
    }
    if (next === current) return;
    current = next;
    // Supabase calls made inside this callback deadlock on the auth lock.
    setTimeout(() => fn(next), 0);
  });
}
