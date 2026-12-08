import { expect, test, type Page } from "@playwright/test";
import {
  ar,
  bodyText,
  byKey,
  count,
  failReads,
  installClock,
  open,
  readSession,
  restoreReads,
  returnToTab,
  setTabVisible,
  signInCookie,
  signInUi,
  signOutEverywhere,
  Tracker,
  writeRawSession,
} from "./support/app";
import { reached } from "./support/env";
import { record } from "./support/record";
import { ORDERS, USERS, createUser, deleteUser, product, reset } from "./support/seed";

// Who is signed in: sign-in and sign-out across tabs and accounts, dead sessions, broken cookies, a slow auth server.

test.beforeEach(async () => {
  await reset();
});

const passwordField = (page: Page) => page.locator('input[type="password"]');
const logoutButton = (page: Page) => page.getByRole("button", { name: ar("logout") });

/** Client-side navigation to the account page, the way a customer gets there: no page reload. */
async function goToAccount(page: Page, tracker: Tracker): Promise<void> {
  await page.locator('header a[href="/account"]').first().click();
  await page.waitForURL("**/account");
  await tracker.settle(page);
}

async function accountTab(page: Page, tracker: Tracker, key: "my_orders" | "my_addresses" | "my_wishlist"): Promise<string> {
  await page.getByRole("button", { name: ar(key) }).click();
  await tracker.settle(page, 600);
  return bodyText(page);
}

test("S07 signing in and out in another tab", async ({ context }) => {
  const watching = await context.newPage();
  const acting = await context.newPage();
  const watchingTracker = new Tracker(watching);
  const actingTracker = new Tracker(acting);

  await open(watching, watchingTracker, "/account?tab=orders");
  await passwordField(watching).waitFor();

  const signInMark = watchingTracker.mark();
  await signInUi(acting, actingTracker, USERS.a);
  await expect(watching.getByText(ORDERS.aPending).first(), "the other tab signs in and shows the orders").toBeVisible();
  await watchingTracker.settle(watching);
  const onSignIn = watchingTracker.since(signInMark);
  record("S07", "another tab signs in: data and auth requests in this tab", count(onSignIn, "data", "auth"), byKey(onSignIn, "data", "auth"));
  expect(byKey(onSignIn)["GET orders"], "the sign-in reads orders once").toBe(1);

  await open(acting, actingTracker, "/account");
  const signOutMark = watchingTracker.mark();
  await logoutButton(acting).click();
  await expect(passwordField(watching), "the other tab signs out too").toBeVisible();
  await watchingTracker.settle(watching);
  expect(await bodyText(watching), "private data is gone from the other tab").not.toContain(ORDERS.aPending);
  const onSignOut = watchingTracker.since(signOutMark);
  record("S07", "another tab signs out: data and auth requests in this tab", count(onSignOut, "data", "auth"), byKey(onSignOut, "data", "auth"));
});

test("S08 customer A signs out and customer B signs in, same tab, no reload", async ({ page }) => {
  const tracker = new Tracker(page);
  await signInUi(page, tracker, USERS.a);
  await goToAccount(page, tracker);
  expect(await accountTab(page, tracker, "my_orders"), "A sees A's order").toContain(ORDERS.aPending);
  expect(await accountTab(page, tracker, "my_addresses"), "A sees A's address").toContain("A Street 1");
  expect(await accountTab(page, tracker, "my_wishlist"), "A sees A's wishlist").toContain(product(1).ar);

  await logoutButton(page).click();
  await passwordField(page).waitFor();
  const afterSignOut = await bodyText(page);
  expect(afterSignOut, "nothing of A is left after sign-out").not.toContain("A Street 1");

  const mark = tracker.mark();
  await signInUi(page, tracker, USERS.b);
  await goToAccount(page, tracker);
  const orders = await accountTab(page, tracker, "my_orders");
  const addresses = await accountTab(page, tracker, "my_addresses");
  const wishlist = await accountTab(page, tracker, "my_wishlist");
  const calls = tracker.since(mark);
  record("S08", "B signs in after A: data and auth requests", count(calls, "data", "auth"), byKey(calls, "data", "auth"));

  expect(orders, "B sees B's order").toContain(ORDERS.b);
  expect(orders, "B does not see A's order").not.toContain(ORDERS.aPending);
  expect(addresses, "B sees B's address").toContain("B Street 9");
  expect(addresses, "B does not see A's address").not.toContain("A Street 1");
  expect(wishlist, "B sees B's wishlist").toContain(product(3).ar);
  expect(wishlist, "B does not see A's wishlist").not.toContain(product(1).ar);
});

test("S09 an admin signs in on a tab that already loaded the catalogue", async ({ page }) => {
  const tracker = new Tracker(page);
  await open(page, tracker, "/products");
  await expect(page.getByText(product(1).ar).first()).toBeVisible();

  await page.locator('header a[href="/account"]').first().click();
  await page.waitForURL("**/account");
  const mark = tracker.mark();
  await signInUi(page, tracker, USERS.admin);
  const calls = tracker.since(mark);
  record("S09", "admin signs in: data and auth requests", count(calls, "data", "auth"), byKey(calls, "data", "auth"));

  // Reach the admin products screen through links only, so the catalogue in memory is what gets shown.
  await goToAccount(page, tracker);
  await page.locator('a[href="/admin"]').first().click();
  await page.waitForURL("**/admin");
  await page.locator('a[href="/admin/products"]:visible').first().click();
  await page.waitForURL("**/admin/products");
  await tracker.settle(page);
  expect(await bodyText(page), "the admin sees unpublished products without reloading").toContain(product(11).ar);
});

test("S08 a user switch starts the page over, so slow reads of the old user never show", { tag: "@cp4" }, async ({ page }) => {
  const tracker = new Tracker(page);
  // `load` fires only for a full document load; in-app navigation does not fire it.
  let loads = 0;
  page.on("load", () => loads++);
  // Every read answers 1.5 s late, so the admin's reads are still in flight when the user changes.
  await page.route("**/rest/v1/**", async (route) => {
    if (route.request().method() === "GET") await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue().catch(() => {});
  });

  await signInUi(page, tracker, USERS.admin);
  await goToAccount(page, tracker);
  await expect(page.locator('a[href="/admin"]').first(), "the admin sees the dashboard button").toBeVisible();

  const before = loads;
  await logoutButton(page).click();
  await passwordField(page).waitFor();
  await signInUi(page, tracker, USERS.b);
  await goToAccount(page, tracker);
  await page.waitForTimeout(2000);
  const text = await bodyText(page);
  record("S08", "admin signs out, B signs in, slow reads: full page loads in between", loads - before);
  expect(text, "B's own name").toContain("Customer B");
  expect(text, "nothing of the admin").not.toContain("e2e-admin@example.com");
  await expect(page.locator('a[href="/admin"]'), "no dashboard button for B").toHaveCount(0);
  if (reached(4)) expect(loads - before, "sign-out and sign-in each load the page in full").toBeGreaterThanOrEqual(2);
});

test("S10 the session is revoked from another device", async ({ page, context }) => {
  await signInCookie(context, USERS.a);
  const tracker = new Tracker(page);
  await open(page, tracker, "/account");
  await expect(logoutButton(page)).toBeVisible();

  await signOutEverywhere(USERS.a);

  const response = await open(page, tracker, "/account");
  const signedOut = (await passwordField(page).count()) > 0;
  record("S10", "revoked session, next full page load: HTTP status", response?.status() ?? 0);
  record("S10", "revoked session, next full page load: shows the sign-in form", signedOut);
  record("S10", "revoked session, next full page load: session cookie removed", (await readSession(context)) === null);
  expect(response?.status()).toBe(200);
  expect(signedOut, "a revoked session is signed out on the next full load").toBe(true);
});

test("S11 the account is deleted while it is signed in", { tag: "@cp4" }, async ({ page, context }) => {
  const email = "e2e-gone@example.com";
  const id = await createUser(email);
  await signInCookie(context, email);
  const tracker = new Tracker(page);
  await open(page, tracker, "/account");
  await expect(logoutButton(page)).toBeVisible();

  await deleteUser(id);

  const response = await open(page, tracker, "/account");
  const signedOut = (await passwordField(page).count()) > 0;
  record("S11", "deleted account, next full page load: HTTP status", response?.status() ?? 0);
  record("S11", "deleted account, next full page load: shows the sign-in form", signedOut);
  expect(response?.status()).toBe(200);
  // The auth server answers `user_not_found`, which auth-js does not treat as a missing session.
  if (reached(4)) expect(signedOut, "a deleted account is signed out on the next full load").toBe(true);
});

test("S12 a broken session cookie never breaks a page", async ({ page, context }) => {
  const tracker = new Tracker(page);
  const far = Math.floor(Date.now() / 1000) + 3600;
  const token = (header: object, payload: object) =>
    [header, payload].map((part) => Buffer.from(JSON.stringify(part)).toString("base64url")).join(".") + ".c2ln";
  const sessionWith = (accessToken: string) =>
    "base64-" +
    Buffer.from(
      JSON.stringify({ access_token: accessToken, refresh_token: "x", expires_at: far, expires_in: 3600, token_type: "bearer", user: { id: "00000000-0000-0000-0000-000000000000" } }),
    ).toString("base64url");

  const cookies: Record<string, string> = {
    "not a session at all": "garbage-not-a-session",
    "token with no expiry": sessionWith(token({ alg: "HS256" }, { sub: "x" })),
    "token signed with an unknown key": sessionWith(token({ alg: "ES256", kid: "nope" }, { sub: "x", exp: far })),
    "token that expired long ago": sessionWith(token({ alg: "HS256" }, { sub: "x", exp: 1000 })),
  };
  for (const [name, value] of Object.entries(cookies)) {
    await writeRawSession(context, value);
    const response = await open(page, tracker, "/about");
    record("S12", `cookie holding a ${name}: HTTP status of /about`, response?.status() ?? 0);
    expect(response?.status(), name).toBe(200);
  }
});

test("S13 a slow auth server does not hold the page's data back", { tag: "@cp4" }, async ({ page, context }) => {
  await signInCookie(context, USERS.a);
  await context.route("**/auth/v1/user", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
  // In the original code this is a race for the auth lock, so one load proves nothing: measure several.
  const rounds = 8;
  let begin = 0;
  let productsAt: number | null = null;
  let userDoneAt: number | null = null;
  page.on("request", (request) => {
    if (productsAt === null && request.url().includes("/rest/v1/products")) productsAt = Date.now() - begin;
  });
  page.on("requestfinished", (request) => {
    if (userDoneAt === null && request.url().includes("/auth/v1/user")) userDoneAt = Date.now() - begin;
  });
  const tracker = new Tracker(page);
  const starts: number[] = [];
  let waited = 0;
  for (let round = 0; round < rounds; round++) {
    productsAt = null;
    userDoneAt = null;
    begin = Date.now();
    await open(page, tracker, "/products");
    expect(productsAt, "the products were requested").not.toBeNull();
    starts.push(productsAt ?? -1);
    if (userDoneAt !== null && (productsAt ?? 0) >= userDoneAt) waited++;
  }
  record("S13", `auth check slowed by 1 s: page loads (of ${rounds}) where the products request waited for it`, waited);
  record("S13", "auth check slowed by 1 s: slowest start of the products request (ms after navigation)", Math.max(...starts), starts);
  if (reached(4)) expect(waited).toBe(0);
});

test("S21 the admin's profile read fails on returning to the tab", { tag: "@cp4" }, async ({ page, context }) => {
  await signInCookie(context, USERS.admin);
  const tracker = new Tracker(page);
  await open(page, tracker, "/admin/orders");
  await expect(page.getByText(ORDERS.aPending).first()).toBeVisible();

  await failReads(page, "profiles");
  await returnToTab(page, tracker);
  await page.waitForTimeout(1500);
  const path = new URL(page.url()).pathname;
  record("S21", "admin on /admin/orders, profile read fails on return: ends up on", path);
  if (reached(4)) expect(path).toBe("/admin/orders");
});

test("S21 the admin's profile read fails on opening an admin screen", { tag: "@cp4" }, async ({ page, context }) => {
  await signInCookie(context, USERS.admin);
  const tracker = new Tracker(page);
  await failReads(page, "profiles");
  await open(page, tracker, "/admin/customers");
  await page.waitForTimeout(1500);
  const path = new URL(page.url()).pathname;
  record("S21", "admin opens /admin/customers, profile read fails: ends up on", path);
  // The server already checked the admin role; a failed read in the browser must offer a retry, not a redirect.
  if (!reached(4)) return;
  expect(path).toBe("/admin/customers");
  await expect(page.getByText(ar("load_failed_title"))).toBeVisible();
  await restoreReads(page, "profiles");
  await page.getByRole("button", { name: ar("try_again") }).click();
  await expect(page.getByText("Customer A").first(), "the retry opens the screen").toBeVisible();
});

test("S21 the admin's hourly profile re-read fails: the admin stays", { tag: "@cp4" }, async ({ page, context }) => {
  await signInCookie(context, USERS.admin);
  await installClock(page);
  const tracker = new Tracker(page);
  await open(page, tracker, "/admin/orders");
  await expect(page.getByText(ORDERS.aPending).first()).toBeVisible();

  await failReads(page, "profiles");
  await setTabVisible(page, false);
  await page.clock.fastForward("01:05:00");
  await setTabVisible(page, true);
  await tracker.settle(page);
  const path = new URL(page.url()).pathname;
  record("S21", "admin on /admin/orders, hourly profile re-read fails: ends up on", path);
  if (!reached(4)) return;
  expect(path).toBe("/admin/orders");
  await expect(page.getByText(ORDERS.aPending).first()).toBeVisible();
  await expect(page.getByText(ar("load_failed_title"))).toHaveCount(0);
});
