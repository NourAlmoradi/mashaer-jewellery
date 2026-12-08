import type { BrowserContext, Page, Request, Response } from "@playwright/test";
import { translations } from "../../../src/lib/i18n";
import { ANON_KEY, BASE_URL, SUPABASE_URL } from "./env";
import { PASSWORD } from "./seed";

/** The Arabic text the site shows for a translation key. The scenarios run the site in Arabic, its default. */
export const ar = (key: keyof typeof translations): string => translations[key].ar;

export type Call = {
  /** "data" is a table read/write or an RPC; "storage" is a file from a bucket; "image" is Next's image optimizer. */
  kind: "data" | "auth" | "storage" | "image" | "api";
  /** e.g. "GET products", "POST rpc/place_order", "GET auth/user". */
  key: string;
};

const APP_ORIGIN = new URL(BASE_URL).origin;

function classify(request: Request): Call | null {
  const url = new URL(request.url());
  const method = request.method();
  if (url.origin === SUPABASE_URL) {
    const rest = /^\/rest\/v1\/(rpc\/)?([^/?]+)/.exec(url.pathname);
    if (rest) return { kind: "data", key: `${method} ${rest[1] ?? ""}${rest[2]}` };
    const auth = /^\/auth\/v1\/(.+)$/.exec(url.pathname);
    if (auth) return { kind: "auth", key: `${method} auth/${auth[1]}` };
    if (url.pathname.startsWith("/storage/v1/")) return { kind: "storage", key: `${method} storage` };
    return null;
  }
  if (url.origin === APP_ORIGIN) {
    if (url.pathname.startsWith("/_next/image")) return { kind: "image", key: "GET /_next/image" };
    if (url.pathname.startsWith("/api/")) return { kind: "api", key: `${method} ${url.pathname}` };
  }
  return null;
}

/** Records the requests a page makes to Supabase and to the app's own API, and knows when they have gone quiet. */
export class Tracker {
  readonly calls: Call[] = [];
  private pending = 0;
  private lastActivity = Date.now();

  constructor(page: Page) {
    page.on("request", (request) => {
      const call = classify(request);
      if (!call) return;
      this.calls.push(call);
      this.pending++;
      this.lastActivity = Date.now();
    });
    const finished = (request: Request) => {
      if (!classify(request)) return;
      this.pending = Math.max(0, this.pending - 1);
      this.lastActivity = Date.now();
    };
    page.on("requestfinished", finished);
    page.on("requestfailed", finished);
  }

  /** A position in the call list; pass it to `since` to get what happened after it. */
  mark(): number {
    return this.calls.length;
  }

  since(mark: number): Call[] {
    return this.calls.slice(mark);
  }

  /**
   * Resolves once no tracked request is in flight and none has started for `quietMs`.
   * 500 ms covers the app's longest chain (catalogue, then cards, then the wishlist read).
   */
  async settle(page: Page, quietMs = 500, capMs = 20_000): Promise<void> {
    const begin = Date.now();
    while (Date.now() - begin < capMs) {
      const idleFor = Date.now() - Math.max(this.lastActivity, begin);
      if (this.pending === 0 && idleFor >= quietMs) return;
      await page.waitForTimeout(50);
    }
  }
}

export const count = (calls: Call[], ...kinds: Call["kind"][]): number =>
  calls.filter((call) => kinds.length === 0 || kinds.includes(call.kind)).length;

/** `{ "GET products": 1, ... }` for the given kinds (all kinds when none is given). */
export function byKey(calls: Call[], ...kinds: Call["kind"][]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const call of calls) {
    if (kinds.length && !kinds.includes(call.kind)) continue;
    out[call.key] = (out[call.key] ?? 0) + 1;
  }
  return out;
}

/** Full page load, then waits for the page's own requests to go quiet. */
export async function open(page: Page, tracker: Tracker, path: string): Promise<Response | null> {
  const response = await page.goto(path, { waitUntil: "load" });
  await tracker.settle(page);
  return response;
}

export const bodyText = (page: Page): Promise<string> => page.evaluate(() => document.body.innerText);

/** Makes the page believe its tab was hidden or shown. The event bubbles because auth-js listens on `window`. */
export async function setTabVisible(page: Page, visible: boolean): Promise<void> {
  await page.evaluate((state) => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
    Object.defineProperty(document, "hidden", { configurable: true, get: () => state === "hidden" });
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
  }, visible ? "visible" : "hidden");
}

/**
 * Lets a scenario move the page's clock forward with `page.clock.fastForward`. Call it before the first navigation.
 * A refreshed token then expires by the page's clock, not the server's, or every later request would refresh again.
 */
export async function installClock(page: Page): Promise<void> {
  await page.clock.install();
  await page.route(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, async (route) => {
    const response = await route.fetch();
    const session = (await response.json()) as Record<string, unknown>;
    delete session.expires_at;
    await route.fulfill({
      status: response.status(),
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify(session),
    });
  });
}

/** The visitor switches to another tab and comes back. */
export async function returnToTab(page: Page, tracker: Tracker): Promise<void> {
  await setTabVisible(page, false);
  await page.waitForTimeout(300);
  await setTabVisible(page, true);
  await tracker.settle(page);
}

/** Signs in through the real form on /account. The site then navigates away from the form. */
export async function signInUi(page: Page, tracker: Tracker, email: string): Promise<void> {
  if (!new URL(page.url(), BASE_URL).pathname.startsWith("/account")) {
    await page.goto("/account", { waitUntil: "load" });
  }
  await page.locator('input[type="password"]').waitFor();
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', PASSWORD);
  await page.click('button[type="submit"]');
  await page.locator('input[type="password"]').waitFor({ state: "detached" });
  await tracker.settle(page);
}

export type Session = {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  expires_in: number;
  token_type: string;
  user: { id: string };
};

const COOKIE = `sb-${new URL(SUPABASE_URL).hostname.split(".")[0]}-auth-token`;
const isSessionCookie = (name: string) => name === COOKIE || name.startsWith(`${COOKIE}.`);

/** Writes a session the way @supabase/ssr stores it: "base64-" + base64url(JSON), split into chunks. */
export async function writeSession(context: BrowserContext, session: Session): Promise<void> {
  await clearSession(context);
  const value = "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url");
  const parts = value.length <= 3000 ? [value] : (value.match(/.{1,3000}/g) ?? []);
  await context.addCookies(
    parts.map((part, i) => ({
      name: parts.length === 1 ? COOKIE : `${COOKIE}.${i}`,
      value: part,
      domain: "localhost",
      path: "/",
      sameSite: "Lax" as const,
    })),
  );
}

/** Puts a raw value where the session cookie lives, for malformed-cookie cases. */
export async function writeRawSession(context: BrowserContext, value: string): Promise<void> {
  await clearSession(context);
  await context.addCookies([{ name: COOKIE, value, domain: "localhost", path: "/", sameSite: "Lax" as const }]);
}

export async function clearSession(context: BrowserContext): Promise<void> {
  for (const cookie of await context.cookies()) {
    if (isSessionCookie(cookie.name)) await context.clearCookies({ name: cookie.name });
  }
}

/** The session currently stored in the browser's cookies, or null. */
export async function readSession(context: BrowserContext): Promise<Session | null> {
  const parts = (await context.cookies())
    .filter((cookie) => isSessionCookie(cookie.name))
    .sort((x, y) => x.name.localeCompare(y.name, "en", { numeric: true }));
  if (parts.length === 0) return null;
  const raw = parts.map((cookie) => cookie.value).join("").replace(/^base64-/, "");
  try {
    return JSON.parse(Buffer.from(raw, "base64url").toString()) as Session;
  } catch {
    return null;
  }
}

/** Signs in through the auth API and stores the session cookie: the state of a customer who signed in earlier. */
export async function signInCookie(context: BrowserContext, email: string): Promise<Session> {
  const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  if (!response.ok) throw new Error(`sign-in for ${email} failed: ${response.status} ${await response.text()}`);
  const session = (await response.json()) as Session;
  await writeSession(context, session);
  return session;
}

/** Signs the user out on every device, the way another browser's sign-out does. Uses a session of its own. */
export async function signOutEverywhere(email: string): Promise<void> {
  const login = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  const session = (await login.json()) as Session;
  const logout = await fetch(`${SUPABASE_URL}/auth/v1/logout?scope=global`, {
    method: "POST",
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${session.access_token}` },
  });
  if (!logout.ok) throw new Error(`global sign-out failed: ${logout.status} ${await logout.text()}`);
}

type CartProduct = { id: string; slug: string; ar: string; en: string; price: number };

/** Fills the persisted cart before the app starts. Later cart changes made by the app are kept. */
export async function putInCart(context: BrowserContext, products: CartProduct[]): Promise<void> {
  const items = products.map((p) => ({ productId: p.id, slug: p.slug, name: { ar: p.ar, en: p.en }, price: p.price, qty: 1 }));
  const stored = JSON.stringify({ state: { items, qrChoice: "per_order" }, version: 1 });
  await context.addInitScript((value) => {
    if (!localStorage.getItem("mashaer-cart")) localStorage.setItem("mashaer-cart", value);
  }, stored);
}

const CATALOGUE_KEYS = ["GET products", "GET collections", "GET categories"];

/** How many of the calls read the catalogue (it is always read as three requests). */
export const catalogueReads = (calls: Call[]): number => calls.filter((call) => CATALOGUE_KEYS.includes(call.key)).length;

/**
 * Makes every read (GET) of the given tables fail with a 500; writes still go through.
 * supabase-js does not retry a 500, so the app sees the failure at once. The CORS header keeps the browser
 * from turning it into a network error, which would be retried for about 7 s.
 */
export async function failReads(page: Page, ...tables: string[]): Promise<void> {
  for (const table of tables) {
    await page.route(`${SUPABASE_URL}/rest/v1/${table}?*`, (route) =>
      route.request().method() === "GET"
        ? route.fulfill({
            status: 500,
            contentType: "application/json",
            headers: { "access-control-allow-origin": "*" },
            body: '{"message":"e2e forced failure"}',
          })
        : route.continue(),
    );
  }
}

/** Lets the given tables be read again. */
export async function restoreReads(page: Page, ...tables: string[]): Promise<void> {
  for (const table of tables) await page.unroute(`${SUPABASE_URL}/rest/v1/${table}?*`);
}
