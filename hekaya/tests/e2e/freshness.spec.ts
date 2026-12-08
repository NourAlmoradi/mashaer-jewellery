import { expect, test } from "@playwright/test";
import { ar, bodyText, byKey, count, failReads, installClock, open, readSession, restoreReads, returnToTab, setTabVisible, signInCookie, Tracker } from "./support/app";
import { api, sql } from "./support/db";
import { reached } from "./support/env";
import { record } from "./support/record";
import { ORDERS, SHIPPING, STORE, USERS, addCustomRequests, addOrder, product, reset } from "./support/seed";

// How fresh the data on screen is: returning to the tab, an hour passing, a silent token refresh.

let users: Awaited<ReturnType<typeof reset>>;

test.beforeEach(async () => {
  users = await reset();
});

test("S03 a customer returns to the tab within the hour", { tag: "@cp4" }, async ({ page, context }) => {
  await signInCookie(context, USERS.a);
  const tracker = new Tracker(page);
  for (const path of ["/", "/products", "/account", "/my-memories"]) {
    await open(page, tracker, path);
    const mark = tracker.mark();
    await returnToTab(page, tracker);
    const calls = tracker.since(mark);
    record("S03", `customer returns to the tab on ${path}: data and auth requests`, count(calls, "data", "auth"), byKey(calls, "data", "auth"));
    // Only the hourly rule reads the settings, and nothing is an hour old yet.
    expect(byKey(calls)["GET admin_settings"] ?? 0, path).toBe(0);
    if (reached(4)) expect(count(calls, "data"), path).toBe(0);
  }
});

// A visitor has no session events, so these measure the hourly rule alone.
const CATALOGUE_AND_SETTINGS = { "GET products": 1, "GET collections": 1, "GET categories": 1, "GET admin_settings": 1 };

test("S04 a visitor returns after two hours: only the stale data is re-read", async ({ page }) => {
  await installClock(page);
  const tracker = new Tracker(page);
  await open(page, tracker, "/products");

  const hiddenMark = tracker.mark();
  await setTabVisible(page, false);
  await page.clock.fastForward("02:00:00");
  await tracker.settle(page);
  expect(count(tracker.since(hiddenMark)), "a hidden tab makes no requests").toBe(0);

  const returnMark = tracker.mark();
  await setTabVisible(page, true);
  await tracker.settle(page);
  const onReturn = tracker.since(returnMark);
  record("S04", "visitor returns to /products after 2 hours: data requests", count(onReturn, "data"), byKey(onReturn, "data"));
  if (reached(3)) expect(byKey(onReturn, "data")).toEqual(CATALOGUE_AND_SETTINGS);

  // Just re-read, so a second return reads nothing.
  const againMark = tracker.mark();
  await returnToTab(page, tracker);
  expect(count(tracker.since(againMark), "data")).toBe(0);
});

test("S05 a visitor's page left visible: re-read once an hour old, then not again", async ({ page }) => {
  await installClock(page);
  const tracker = new Tracker(page);
  await open(page, tracker, "/products");

  const earlyMark = tracker.mark();
  await page.clock.fastForward("00:50:00");
  await tracker.settle(page);
  expect(count(tracker.since(earlyMark), "data"), "nothing is an hour old at 50 minutes").toBe(0);

  const hourMark = tracker.mark();
  await page.clock.fastForward("00:15:00");
  await tracker.settle(page);
  const atHour = tracker.since(hourMark);
  record("S05", "visitor's /products visible for 65 minutes: data requests", count(atHour, "data"), byKey(atHour, "data"));
  if (reached(3)) expect(byKey(atHour, "data")).toEqual(CATALOGUE_AND_SETTINGS);

  const laterMark = tracker.mark();
  await page.clock.fastForward("00:20:00");
  await tracker.settle(page);
  expect(count(tracker.since(laterMark), "data"), "re-read 20 minutes ago, so nothing again").toBe(0);
  expect(await bodyText(page)).toContain(product(1).ar);
});

test("S15 an hourly re-read that fails keeps the data and is retried", async ({ page }) => {
  await installClock(page);
  const tracker = new Tracker(page);
  await open(page, tracker, "/products");
  await failReads(page, "products");

  const failMark = tracker.mark();
  await page.clock.fastForward("01:05:00");
  await tracker.settle(page);
  const failed = tracker.since(failMark);
  const text = await bodyText(page);
  record("S15", "hourly re-read of the catalogue fails: products stay on screen", text.includes(product(1).ar));
  expect(text).toContain(product(1).ar);
  expect(text).not.toContain(ar("load_failed_title"));
  if (!reached(3)) return;
  expect(byKey(failed)["GET products"], "the re-read was tried").toBe(1);

  // The failure left the last read time as it was, so the next check tries again.
  await restoreReads(page, "products");
  const retryMark = tracker.mark();
  await page.clock.fastForward("00:02:00");
  await tracker.settle(page);
  expect(byKey(tracker.since(retryMark))["GET products"]).toBe(1);

  const doneMark = tracker.mark();
  await page.clock.fastForward("00:05:00");
  await tracker.settle(page);
  expect(count(tracker.since(doneMark), "data"), "it worked, so nothing more for an hour").toBe(0);
});

test("S05 two tabs: each re-reads on its own, and a hidden one never does", async ({ context }) => {
  const shown = await context.newPage();
  const hidden = await context.newPage();
  await installClock(shown);
  await installClock(hidden);
  const shownTracker = new Tracker(shown);
  const hiddenTracker = new Tracker(hidden);
  await open(shown, shownTracker, "/products");
  await open(hidden, hiddenTracker, "/products");
  await setTabVisible(hidden, false);

  const shownMark = shownTracker.mark();
  const hiddenMark = hiddenTracker.mark();
  // The fake clock belongs to the browser context, so this moves both tabs.
  await shown.clock.fastForward("01:05:00");
  await shownTracker.settle(shown);
  await hiddenTracker.settle(hidden);
  expect(count(hiddenTracker.since(hiddenMark)), "the hidden tab").toBe(0);
  if (!reached(3)) return;
  expect(byKey(shownTracker.since(shownMark), "data"), "the visible tab").toEqual(CATALOGUE_AND_SETTINGS);

  const returnMark = hiddenTracker.mark();
  await setTabVisible(hidden, true);
  await hiddenTracker.settle(hidden);
  expect(byKey(hiddenTracker.since(returnMark), "data"), "the hidden tab on its return").toEqual(CATALOGUE_AND_SETTINGS);
});

test("S03 a visitor returns to the tab", async ({ page }) => {
  const tracker = new Tracker(page);
  await open(page, tracker, "/products");
  const mark = tracker.mark();
  await returnToTab(page, tracker);
  const calls = tracker.since(mark);
  record("S03", "visitor returns to the tab on /products: data and auth requests", count(calls, "data", "auth"), byKey(calls, "data", "auth"));
  expect(count(calls, "data", "auth")).toBe(0);
});

test("S03 the admin returns to the tab", async ({ page, context }) => {
  await signInCookie(context, USERS.admin);
  const tracker = new Tracker(page);
  const screens = ["/admin", "/admin/orders", "/admin/products", "/admin/collections", "/admin/customers", "/admin/custom-requests", "/admin/qr", "/admin/settings"];
  // These screens show no orders, so neither opening them nor returning to them reads orders.
  const withoutOrders = ["/admin/products", "/admin/collections", "/admin/custom-requests", "/admin/settings"];
  for (const path of screens) {
    const openMark = tracker.mark();
    const response = await open(page, tracker, path);
    expect(response?.status(), path).toBe(200);
    const opened = tracker.since(openMark);
    const mark = tracker.mark();
    await returnToTab(page, tracker);
    const calls = tracker.since(mark);
    expect(new URL(page.url()).pathname, "the admin stays on the screen").toBe(path);
    record("S03", `admin returns to the tab on ${path}: data, auth and API requests`, count(calls, "data", "auth", "api"), byKey(calls, "data", "auth", "api"));
    if (withoutOrders.includes(path)) {
      expect(byKey(opened)["GET orders"] ?? 0, `${path} opened`).toBe(0);
      expect(byKey(calls)["GET orders"] ?? 0, `${path} return`).toBe(0);
    }
    if (reached(3)) {
      // Every return re-reads what the screen shows, whatever its age (D2).
      for (const key of RETURN_READS[path] ?? []) {
        expect(byKey(calls, "data", "api")[key] ?? 0, `${path} return: ${key}`).toBeGreaterThanOrEqual(1);
      }
    }
  }
});

const RETURN_READS: Record<string, string[]> = {
  "/admin": ["GET orders", "GET memories"],
  "/admin/orders": ["GET orders"],
  "/admin/products": ["GET products"],
  "/admin/collections": ["GET collections"],
  "/admin/customers": ["GET orders"],
  "/admin/custom-requests": ["GET /api/admin/custom-requests"],
  "/admin/qr": ["GET orders", "GET products", "GET memories"],
  "/admin/settings": ["GET admin_settings"],
};

test("S03 a return re-reads the settings without wiping what the admin typed", async ({ page, context }) => {
  await signInCookie(context, USERS.admin);
  const tracker = new Tracker(page);
  await open(page, tracker, "/admin/settings");
  const email = page.locator('input[type="email"]').first();
  await expect(email).toHaveValue(STORE.email);

  // Unedited: a value saved elsewhere shows after the return.
  await api("PATCH", "/rest/v1/admin_settings?id=eq.1", { data: { store: { ...STORE, email: "elsewhere@example.com" }, shipping: SHIPPING } });
  const mark = tracker.mark();
  await returnToTab(page, tracker);
  const reread = byKey(tracker.since(mark))["GET admin_settings"] ?? 0;
  record("S03", "/admin/settings return: settings re-read", reread);
  if (reached(3)) {
    expect(reread).toBeGreaterThanOrEqual(1);
    await expect(email).toHaveValue("elsewhere@example.com");
  }

  // Edited: the next return keeps the draft.
  await email.fill("typed@example.com");
  await returnToTab(page, tracker);
  await expect(email).toHaveValue("typed@example.com");
});

test("S03 custom requests: a return keeps loaded pages, adds new ones, and fails quietly", async ({ page, context }) => {
  addCustomRequests(55, "زبونة", 1);
  await signInCookie(context, USERS.admin);
  const tracker = new Tracker(page);
  await open(page, tracker, "/admin/custom-requests");
  const listed = page.locator("div.space-y-2 > button", { hasText: "زبون" });
  await expect(listed).toHaveCount(50);
  await page.getByRole("button", { name: "تحميل المزيد" }).click();
  await expect(listed).toHaveCount(55);

  addCustomRequests(1, "زبون جديد");
  await returnToTab(page, tracker);
  const afterReturn = await listed.count();
  record("S03", "custom requests: 55 loaded, one new, return to the tab: requests listed", afterReturn);
  if (!reached(3)) return;
  expect(afterReturn).toBe(56);
  await expect(listed.first()).toContainText("زبون جديد 01");

  const alert = page.getByText("تعذّر تحميل الطلبات");
  await page.route("**/api/admin/custom-requests?*", (route) => route.fulfill({ status: 500, body: "{}" }));
  await returnToTab(page, tracker);
  await expect(alert, "an automatic re-read that fails stays quiet").toHaveCount(0);
  await expect(listed).toHaveCount(56);
  await page.getByRole("button", { name: "تحديث" }).click();
  await expect(alert, "a Refresh the admin pressed says it failed").toBeVisible();
});

test("S03 a return does not reset the product being edited", async ({ page, context }) => {
  await signInCookie(context, USERS.admin);
  const tracker = new Tracker(page);
  await open(page, tracker, "/admin/products");
  await page.locator("tr").filter({ hasText: product(1).en }).getByRole("button", { name: ar("edit") }).click();
  const nameAr = page.locator("label", { hasText: `${ar("product_name")} (AR)` }).locator("..").locator("input").first();
  await expect(nameAr).toHaveValue(product(1).ar);
  await nameAr.fill("اسم قيد التعديل");
  const mark = tracker.mark();
  await returnToTab(page, tracker);
  record("S03", "/admin/products return while editing: catalogue re-read", byKey(tracker.since(mark))["GET products"] ?? 0);
  await expect(nameAr).toHaveValue("اسم قيد التعديل");
});

test("S04 a customer returns to the tab after more than an hour", async ({ page, context }) => {
  await signInCookie(context, USERS.a);
  await installClock(page);
  const tracker = new Tracker(page);
  await open(page, tracker, "/account");

  const hiddenMark = tracker.mark();
  await setTabVisible(page, false);
  await page.clock.fastForward("01:05:00");
  await tracker.settle(page);
  const whileHidden = tracker.since(hiddenMark);
  record("S04", "tab hidden for 65 minutes: requests made while hidden", count(whileHidden), byKey(whileHidden));
  expect(count(whileHidden), "a hidden tab makes no requests").toBe(0);

  const returnMark = tracker.mark();
  await setTabVisible(page, true);
  await tracker.settle(page);
  const onReturn = tracker.since(returnMark);
  record("S04", "return to /account after 65 minutes: data and auth requests", count(onReturn, "data", "auth"), byKey(onReturn, "data", "auth"));
  expect(await bodyText(page), "the customer is still signed in with their data").toContain(ORDERS.aPending);
  if (reached(3)) {
    // Everything on /account is over an hour old.
    for (const key of ["GET products", "GET collections", "GET categories", "GET admin_settings", "GET orders", "GET wishlist", "GET addresses", "GET memories", "GET profiles"]) {
      expect(byKey(onReturn)[key] ?? 0, key).toBeGreaterThanOrEqual(1);
    }
  }
});

test("S04 opening /account re-reads the orders an earlier page loaded", async ({ page, context }) => {
  await signInCookie(context, USERS.a);
  const tracker = new Tracker(page);
  await open(page, tracker, "/account");
  await expect(page.getByText(ORDERS.aPending).first()).toBeVisible();
  await page.locator('main a[href="/products"]').first().click();
  await page.waitForURL("**/products");
  await tracker.settle(page);

  await addOrder("HK-E2E-NEW9", users.a);
  await page.locator('header a[href="/account"]').first().click();
  await page.waitForURL("**/account");
  await tracker.settle(page);
  const shows = (await bodyText(page)).includes("HK-E2E-NEW9");
  record("S04", "/account opened again without a reload: shows an order placed meanwhile", shows);
  if (reached(3)) expect(shows).toBe(true);
});

test("S05 a page left visible for more than an hour", async ({ page, context }) => {
  await signInCookie(context, USERS.a);
  await installClock(page);
  const tracker = new Tracker(page);
  await open(page, tracker, "/account");
  const mark = tracker.mark();
  await page.clock.fastForward("01:05:00");
  await tracker.settle(page);
  const calls = tracker.since(mark);
  record("S05", "/account left visible for 65 minutes: data and auth requests", count(calls, "data", "auth"), byKey(calls, "data", "auth"));
  expect(await bodyText(page)).toContain(ORDERS.aPending);
  if (reached(3)) {
    for (const key of ["GET products", "GET admin_settings", "GET orders", "GET wishlist", "GET addresses", "GET memories", "GET profiles"]) {
      expect(byKey(calls)[key] ?? 0, key).toBeGreaterThanOrEqual(1);
    }
  }
});

test("S06 the silent token refresh", { tag: "@cp4" }, async ({ page, context }) => {
  const before = await signInCookie(context, USERS.a);
  await installClock(page);
  const tracker = new Tracker(page);
  await open(page, tracker, "/account");
  const mark = tracker.mark();
  // The token lasts 60 minutes and is renewed within its last 90 seconds.
  await page.clock.fastForward("00:59:00");
  await tracker.settle(page);
  const calls = tracker.since(mark);
  const after = await readSession(context);
  expect(after?.access_token, "the token was renewed").not.toBe(before.access_token);
  record("S06", "token refresh on /account: data requests it caused", count(calls, "data"), byKey(calls, "data", "auth"));
  if (reached(4)) expect(count(calls, "data")).toBe(0);
  expect(await bodyText(page), "still signed in, data still on screen").toContain(ORDERS.aPending);
});

test("S20 the admin sees a new order", async ({ page, context }) => {
  await signInCookie(context, USERS.admin);
  await installClock(page);
  const tracker = new Tracker(page);
  await open(page, tracker, "/admin/orders");
  expect(await bodyText(page)).toContain(ORDERS.aPending);

  await addOrder("HK-E2E-NEW1", users.a);
  await returnToTab(page, tracker);
  const onReturn = (await bodyText(page)).includes("HK-E2E-NEW1");
  record("S20", "a new order shows after returning to the tab", onReturn);
  expect(onReturn).toBe(true);

  // Leave the orders screen and open it again from the sidebar, with no page reload.
  await page.locator('a[href="/admin/settings"]:visible').first().click();
  await page.waitForURL("**/admin/settings");
  await tracker.settle(page);
  await addOrder("HK-E2E-NEW2", users.a);
  await page.locator('a[href="/admin/orders"]:visible').first().click();
  await page.waitForURL("**/admin/orders");
  await tracker.settle(page);
  const onOpen = (await bodyText(page)).includes("HK-E2E-NEW2");
  record("S20", "a new order shows when the orders screen is opened again", onOpen);
  if (reached(3)) expect(onOpen).toBe(true);

  await addOrder("HK-E2E-NEW3", users.a);
  await page.clock.fastForward("01:05:00");
  await tracker.settle(page);
  const hourly = (await bodyText(page)).includes("HK-E2E-NEW3");
  record("S20", "a new order shows within 65 minutes while the screen stays visible", hourly);
  expect(hourly).toBe(true);
});

test("S03 a slow hourly re-read of the account memories never replaces a newer one", { tag: "@review" }, async ({ page, context }) => {
  await installClock(page);
  await signInCookie(context, USERS.a);
  // The 2nd read is answered now but delivered late; the 3rd, made after a new memory exists, lands first.
  let reads = 0;
  let deliver!: () => void;
  const late = new Promise<void>((resolve) => (deliver = resolve));
  await page.route("**/rest/v1/memories?*", async (route) => {
    reads++;
    if (reads !== 2) return route.continue();
    const response = await route.fetch();
    await late;
    await route.fulfill({ response });
  });
  const shown = () => page.evaluate(() => /(\d+) ذكرى/.exec(document.body.innerText)?.[1] ?? "(none)");
  const tracker = new Tracker(page);
  await open(page, tracker, "/account?tab=memories");
  const first = await shown();

  await page.clock.fastForward("01:05:00");
  await expect.poll(() => reads).toBe(2);
  sql(`insert into public.memories (token, order_id, product_id, product_label, pin_hash, title, message)
       values ('e2etok0002', '${ORDERS.aDelivered}', '${product(1).id}', 'Gold Star Necklace', crypt('1234', gen_salt('bf')), 'Second memory of A', 'Newer')`);
  await page.clock.fastForward("01:05:00");
  await expect.poll(() => reads).toBe(3);
  await expect.poll(shown).toBe("2");

  deliver();
  await page.waitForTimeout(800);
  const after = await shown();
  record("S03", "account memories: count at open / after the late older read is delivered", `${first} / ${after}`);
  expect(first).toBe("1");
  expect(after).toBe("2");
});
