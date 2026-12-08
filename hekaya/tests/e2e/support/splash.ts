/** Browser state with the splash switched off (lib/splash.ts), so a scenario's pages are never covered by it. */
export const SPLASH_OFF = {
  cookies: [
    { name: "mashaer-splash", value: "1", domain: "localhost", path: "/", expires: -1, httpOnly: false, secure: false, sameSite: "Lax" as const },
  ],
  origins: [],
};

/** Browser state of a first-time visitor. */
export const FIRST_VISIT = { cookies: [], origins: [] };
