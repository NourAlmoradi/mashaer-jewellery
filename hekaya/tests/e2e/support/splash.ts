/** Switches the splash off (lib/splash.ts) and changes nothing else. */
export const SPLASH_COOKIE = { name: "mashaer-splash", value: "1", domain: "localhost", path: "/", expires: -1, httpOnly: false, secure: false, sameSite: "Lax" as const };

/** Scenario browser state: no splash, and Arabic chosen, the UI the assertions are written against. */
export const SPLASH_OFF = {
  cookies: [SPLASH_COOKIE, { ...SPLASH_COOKIE, name: "mashaer-locale", value: "ar" }],
  origins: [],
};

/** Browser state of a first-time visitor. */
export const FIRST_VISIT = { cookies: [], origins: [] };
