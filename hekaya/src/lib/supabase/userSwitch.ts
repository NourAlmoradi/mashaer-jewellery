"use client";

import { onUserChange } from "@/lib/supabase/onUserChange";

// D1 (2026-11-28): when the signed-in user really changes, the page starts over
// with a full load, so nothing read for the previous user can stay on screen.

/** Pages that set up a session themselves (recovery, email confirmation) and then leave with `leaveTo`. */
const SELF_NAVIGATING = ["/account/reset-password", "/account/confirm"];

let leaving = false;

/** Call before an auth action that will leave the page itself, so the automatic reload stays out of its way. */
export function expectToLeave(): void {
  leaving = true;
}

/** The auth action failed and the page stays: user changes reload it again. */
export function stayOnPage(): void {
  leaving = false;
}

/** Leaves with a full page load, so the next page starts from the new user's data. */
export function leaveTo(dest: string): void {
  leaving = true;
  window.location.assign(dest);
}

if (typeof window !== "undefined") {
  onUserChange(() => {
    if (leaving || SELF_NAVIGATING.some((path) => window.location.pathname.startsWith(path))) return;
    window.location.reload();
  });
}
