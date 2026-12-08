import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { ar, bodyText, failReads, open, putInCart, restoreReads, returnToTab, signInCookie, Tracker } from "./support/app";
import { payButton, shownTotal, toPayment } from "./support/checkout";
import { sql } from "./support/db";
import { reached } from "./support/env";
import { record } from "./support/record";
import { ORDERS, PIN, SHIPPING, STORE, TOKENS, USERS, product, reset } from "./support/seed";

// What a screen says when a read fails: it must never claim that the data is empty or missing.

// The message CP2 adds (i18n key `load_failed_title`).
const LOAD_FAILED = "تعذّر تحميل البيانات";

test.beforeEach(async () => {
  await reset();
});

type Case = {
  path: string;
  /** Tables whose reads fail. */
  tables: string[];
  /** The untrue statement the original code makes when those reads fail. */
  falseText: string;
  /** Text the screen shows once the read works. */
  realText: string;
};

const visitorCases: Case[] = [
  { path: "/products", tables: ["products"], falseText: ar("no_results"), realText: product(1).ar },
  { path: "/collections", tables: ["collections"], falseText: ar("no_collections"), realText: "هدايا المواليد" },
];

const customerCases: Case[] = [
  { path: "/account", tables: ["orders"], falseText: "لا توجد طلبات بعد", realText: ORDERS.aPending },
  { path: "/account?tab=orders", tables: ["orders"], falseText: "لا توجد طلبات بعد", realText: ORDERS.aPending },
  { path: "/account?tab=memories", tables: ["memories"], falseText: "لا توجد ذكريات بعد", realText: "Memory of A" },
  { path: "/account?tab=addresses", tables: ["addresses"], falseText: "لا توجد عناوين محفوظة", realText: "A Street 1" },
  { path: "/account?tab=wishlist", tables: ["wishlist"], falseText: "قائمة المفضلة فارغة", realText: product(1).ar },
  { path: "/account?tab=wishlist", tables: ["products", "collections", "categories"], falseText: "قائمة المفضلة فارغة", realText: product(1).ar },
  { path: "/my-memories", tables: ["memories"], falseText: ar("my_memories_empty"), realText: "Memory of A" },
  { path: `/order-confirmation/${ORDERS.aPending}`, tables: ["orders"], falseText: ar("order_not_found"), realText: ORDERS.aPending },
];

const adminCases: Case[] = [
  { path: "/admin/orders", tables: ["orders"], falseText: "لا توجد طلبات.", realText: ORDERS.aPending },
  { path: "/admin/products", tables: ["products"], falseText: "لا توجد نتائج.", realText: product(1).en },
  { path: "/admin/collections", tables: ["collections"], falseText: "لا توجد نتائج.", realText: "هدايا المواليد" },
  { path: "/admin/qr", tables: ["orders"], falseText: "لا توجد رموز QR بعد", realText: TOKENS.aPending },
];

const retryButton = (page: Page) => page.getByRole("button", { name: ar("try_again") }).first();

async function runCases(context: BrowserContext, cases: Case[]): Promise<void> {
  for (const item of cases) {
    const page = await context.newPage();
    const tracker = new Tracker(page);
    await failReads(page, ...item.tables);
    await open(page, tracker, item.path);
    const text = await bodyText(page);
    const saysFalse = text.includes(item.falseText);
    const saysFailed = text.includes(LOAD_FAILED);
    const name = `${item.path} when the ${item.tables.join(" and ")} read fails`;
    record("S14", `${name}: says "${item.falseText}"`, saysFalse);
    record("S14", `${name}: says it could not load`, saysFailed);
    if (reached(2)) {
      expect(saysFalse, name).toBe(false);
      expect(saysFailed, name).toBe(true);

      // The read works again: the retry button brings the real data and the message goes.
      await restoreReads(page, ...item.tables);
      await retryButton(page).click();
      await expect(page.getByText(item.realText).first(), `${name}: after retry`).toBeVisible();
      await expect(page.getByText(LOAD_FAILED), `${name}: after retry`).toHaveCount(0);
      expect(await bodyText(page), `${name}: after retry`).not.toContain(item.falseText);
    }
    await page.close();
  }
}

test("S14 a visitor's screens when a first read fails", async ({ context }) => {
  await runCases(context, visitorCases);
});

test("S14 a customer's screens when a first read fails", async ({ context }) => {
  await signInCookie(context, USERS.a);
  await runCases(context, customerCases);
});

test("S14 the admin's screens when a first read fails", async ({ context }) => {
  await signInCookie(context, USERS.admin);
  await runCases(context, adminCases);
});

test("S14 the admin dashboard when the orders read fails", async ({ page, context }) => {
  await signInCookie(context, USERS.admin);
  const tracker = new Tracker(page);
  await failReads(page, "orders", "memories");
  await open(page, tracker, "/admin");
  // Each tile is a label with its value next to it.
  const tile = async (label: string) =>
    page.evaluate((wanted) => {
      const node = [...document.querySelectorAll("p, span, div")].find((el) => el.children.length === 0 && el.textContent?.trim() === wanted);
      return node?.parentElement?.innerText.replace(/\s+/g, " ").trim() ?? "tile not found";
    }, label);
  const ordersTile = await tile(ar("admin_total_orders"));
  const qrTile = await tile(ar("admin_active_qr"));
  const saysFailed = (await bodyText(page)).includes(LOAD_FAILED);
  record("S14", "/admin when the orders read fails: the orders tile reads", ordersTile);
  record("S14", "/admin when the memories read fails: the QR tile reads", qrTile);
  record("S14", "/admin when the orders read fails: says it could not load", saysFailed);
  if (!reached(2)) return;
  for (const label of ["admin_total_orders", "admin_total_revenue", "admin_total_customers", "admin_active_qr"] as const) {
    expect(await tile(ar(label)), label).toBe(`— ${ar(label)}`);
  }
  expect(saysFailed).toBe(true);

  await restoreReads(page, "orders", "memories");
  await retryButton(page).click();
  await expect(page.getByText(LOAD_FAILED)).toHaveCount(0);
  // A month-on-month change can sit in front of the value, so match its end only.
  await expect.poll(() => tile(ar("admin_total_orders"))).toContain(`3 ${ar("admin_total_orders")}`);
  await expect(page.getByText(ORDERS.aPending).first()).toBeVisible();
});

test("S14 admin customers when the orders read fails", async ({ page, context }) => {
  await signInCookie(context, USERS.admin);
  const tracker = new Tracker(page);
  await failReads(page, "orders");
  await open(page, tracker, "/admin/customers");
  const text = await bodyText(page);
  record("S14", "/admin/customers when the orders read fails: lists customer A", text.includes("Customer A"));
  record("S14", '/admin/customers when the orders read fails: says "لم يطلب بعد"', text.includes("لم يطلب بعد"));
  record("S14", "/admin/customers when the orders read fails: says it could not load", text.includes(LOAD_FAILED));
  if (!reached(2)) return;
  expect(text).toContain(LOAD_FAILED);
  expect(text).not.toContain("لم يطلب بعد");
  expect(text).not.toContain("لا يوجد عملاء بعد");
  expect(text).not.toContain("Customer A");

  await restoreReads(page, "orders");
  await retryButton(page).click();
  await expect(page.getByText("Customer A").first()).toBeVisible();
  await expect(page.getByText(LOAD_FAILED)).toHaveCount(0);
});

test("S14 admin customers when the profiles read fails", async ({ page, context }) => {
  await signInCookie(context, USERS.admin);
  const tracker = new Tracker(page);
  await open(page, tracker, "/admin");
  // Fail only the screen's own read: the admin's profile was read when the shell opened.
  await failReads(page, "profiles");
  await page.getByRole("link", { name: "العملاء" }).first().click();
  await expect(page.getByText("Customer A").first()).toBeVisible();
  const text = await bodyText(page);
  record("S14", "/admin/customers when the profiles read fails: shows the note", text.includes(ar("admin_profiles_load_failed")));
  if (reached(2)) expect(text).toContain(ar("admin_profiles_load_failed"));
  expect(text).toContain("Customer B");
});

test("S14 admin QR when the memories read fails", async ({ page, context }) => {
  await signInCookie(context, USERS.admin);
  const tracker = new Tracker(page);
  await failReads(page, "memories");
  await open(page, tracker, "/admin/qr");
  await expect(page.getByText(TOKENS.aPending).first()).toBeVisible();
  const row = page.locator("tr").filter({ hasText: TOKENS.aPending });
  const rowText = (await row.innerText()).replace(/\s+/g, " ");
  record("S14", "/admin/qr when the memories read fails: the row of a set-up memory reads", rowText);
  if (!reached(2)) return;
  expect(rowText).not.toContain(ar("admin_qr_pending"));
  expect(rowText).not.toContain(ar("admin_qr_active"));
  await expect(page.getByText(ar("admin_memories_load_failed"))).toBeVisible();

  await restoreReads(page, "memories");
  await retryButton(page).click();
  await expect(row.getByText(ar("admin_qr_active"))).toBeVisible();
  await expect(page.getByText(ar("admin_memories_load_failed"))).toHaveCount(0);
  // TOKENS.aDelivered has no memory yet.
  await expect(page.locator("tr").filter({ hasText: TOKENS.aDelivered }).getByText(ar("admin_qr_pending"))).toBeVisible();
});

test("S14 a product page with no server copy", async ({ page, context }) => {
  const tracker = new Tracker(page);
  // A slug that does not exist: "not found" only once the catalogue was really read.
  await failReads(page, "products", "collections", "categories");
  await open(page, tracker, "/product/no-such-piece");
  const failedText = await bodyText(page);
  record("S14", "/product/<missing slug> when the catalogue read fails: says it could not load", failedText.includes(LOAD_FAILED));
  if (reached(2)) {
    expect(failedText).toContain(LOAD_FAILED);
    await restoreReads(page, "products", "collections", "categories");
    await retryButton(page).click();
    await expect(page.getByText(LOAD_FAILED)).toHaveCount(0);
    await expect(page.getByText(ar("not_found_title")).first()).toBeVisible();
  }

  // An unpublished piece has no server copy either; the admin sees it once the catalogue arrives.
  await signInCookie(context, USERS.admin);
  await open(page, tracker, "/product/e2e-hidden-ring");
  await expect(page.getByRole("heading", { name: "خاتم غير منشور" }).first()).toBeVisible();
});

test("S14 a lost connection, not just a server error", async ({ page }) => {
  // A dropped connection is retried by supabase-js (1 s, 2 s, 4 s) before the app hears about it.
  await page.route("**/rest/v1/products?*", (route) => route.abort());
  const begin = Date.now();
  await page.goto("/products", { waitUntil: "load" });
  const empty = page.getByText(ar("no_results")).first();
  const failed = page.getByText(LOAD_FAILED).first();
  let saidEmptyAt: number | null = null;
  let saidFailedAt: number | null = null;
  while (Date.now() - begin < 12_000 && saidFailedAt === null) {
    if (saidEmptyAt === null && (await empty.isVisible())) saidEmptyAt = Date.now() - begin;
    if (await failed.isVisible()) saidFailedAt = Date.now() - begin;
    await page.waitForTimeout(100);
  }
  record("S14", `/products with the connection lost: "${ar("no_results")}" first shown after (ms)`, saidEmptyAt ?? "never");
  record("S14", "/products with the connection lost: failure message shown after (ms)", saidFailedAt ?? "never");
  if (reached(2)) {
    expect(saidEmptyAt).toBeNull();
    expect(saidFailedAt).not.toBeNull();
  }
});

test("S15 a refresh that fails keeps the data on screen", async ({ page, context }) => {
  await signInCookie(context, USERS.a);
  const tracker = new Tracker(page);

  await open(page, tracker, "/account?tab=orders");
  await expect(page.getByText(ORDERS.aPending).first()).toBeVisible();
  await failReads(page, "orders");
  await returnToTab(page, tracker);
  const ordersKept = (await bodyText(page)).includes(ORDERS.aPending);
  const ordersMessage = (await bodyText(page)).includes(LOAD_FAILED);
  record("S15", "/account orders, refresh fails on return: orders stay on screen", ordersKept);
  record("S15", "/account orders, refresh fails on return: a failure message appears", ordersMessage);
  expect(ordersKept).toBe(true);
  if (reached(2)) expect(ordersMessage).toBe(false);
  await restoreReads(page, "orders");

  await open(page, tracker, "/products");
  await expect(page.getByText(product(1).ar).first()).toBeVisible();
  await failReads(page, "products", "collections", "categories");
  await returnToTab(page, tracker);
  const productsKept = (await bodyText(page)).includes(product(1).ar);
  const productsMessage = (await bodyText(page)).includes(LOAD_FAILED);
  record("S15", "/products, refresh fails on return: products stay on screen", productsKept);
  record("S15", "/products, refresh fails on return: a failure message appears", productsMessage);
  expect(productsKept).toBe(true);
  if (reached(2)) expect(productsMessage).toBe(false);
});

test("S16 checkout when the shipping rates cannot be read", { tag: "@cp5" }, async ({ page, context }) => {
  await signInCookie(context, USERS.a);
  await putInCart(context, [product(3)]);
  const tracker = new Tracker(page);
  await failReads(page, "admin_settings");
  await open(page, tracker, "/checkout");
  await toPayment(page, USERS.a);

  const real = product(3).price + SHIPPING.dubai;
  const shown = await shownTotal(page);
  record("S16", `checkout, rates unreadable: total shown to the customer (the real one is ${real})`, Number.isNaN(shown) ? "(none)" : shown);

  const canPay = await payButton(page).isEnabled();
  record("S16", "checkout, rates unreadable: the pay button is enabled", canPay);
  if (reached(5)) {
    expect(canPay, "placing the order is blocked until the rates are read").toBe(false);
    expect((await bodyText(page)).includes(LOAD_FAILED)).toBe(true);
    // Retry reads the rates again; the button then carries the real total.
    await restoreReads(page, "admin_settings");
    await page.getByRole("button", { name: ar("try_again") }).click();
    await expect(payButton(page)).toBeEnabled();
    expect(await shownTotal(page)).toBe(real);
    await payButton(page).click();
    await page.waitForURL("**/order-confirmation/**");
    expect(Number(sql(`select total from public.orders where id not like 'HK-E2E-%' order by created_at desc limit 1`))).toBe(real);
    return;
  }
  await payButton(page).click();
  await page.waitForURL("**/order-confirmation/**");
  const charged = Number(sql(`select total from public.orders where id not like 'HK-E2E-%' order by created_at desc limit 1`));
  record("S16", "checkout, rates unreadable: total the server recorded for that order", charged);
});

test("S16 checkout while the shipping rates are still loading", { tag: "@cp5" }, async ({ page, context }) => {
  await signInCookie(context, USERS.a);
  await putInCart(context, [product(3)]);
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/rest/v1/admin_settings?*", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/checkout", { waitUntil: "load" });
  await toPayment(page, USERS.a);

  const canPay = await payButton(page).isEnabled();
  const says = (await bodyText(page)).includes(ar("checkout_rates_loading"));
  record("S16", "checkout, rates still loading: the pay button is enabled", canPay);
  record("S16", "checkout, rates still loading: says the rates are loading", says);
  release();
  if (reached(5)) {
    expect(canPay).toBe(false);
    expect(says).toBe(true);
    await expect(payButton(page)).toBeEnabled();
    expect(await shownTotal(page)).toBe(product(3).price + SHIPPING.dubai);
  }
});

test("S16 admin settings when they cannot be read", async ({ page, context }) => {
  await signInCookie(context, USERS.admin);
  const tracker = new Tracker(page);
  await failReads(page, "admin_settings");
  await open(page, tracker, "/admin/settings");

  const emailField = page.locator('input[type="email"]').first();
  const formShown = (await emailField.count()) > 0;
  record("S16", "/admin/settings, read failed: the form is shown", formShown);
  record("S16", "/admin/settings, read failed: says it could not load", (await bodyText(page)).includes(LOAD_FAILED));
  if (reached(2)) {
    expect(formShown, "no form, so nothing wrong can be saved").toBe(false);
    await expect(page.getByText(ar("settings_load_failed"))).toBeVisible();
    expect(sql(`select data->'store'->>'email' from public.admin_settings where id = 1`)).toBe(STORE.email);

    // Once the read works, the retry shows the form with the saved values.
    await restoreReads(page, "admin_settings");
    await retryButton(page).click();
    await expect(emailField).toHaveValue(STORE.email);
    await page.getByRole("button", { name: ar("admin_tab_shipping") }).click();
    await expect(page.locator('input[type="number"]').first()).toHaveValue(String(SHIPPING.dubai));
    return;
  }
  record("S16", `/admin/settings, read failed: contact email in the form (saved one is ${STORE.email})`, (await emailField.inputValue()) || "(blank)");

  await page.getByRole("button", { name: ar("admin_save_store") }).click();
  await expect(page.getByText(ar("admin_settings_saved")).first()).toBeVisible();
  const saved = sql(`select data->'store'->>'email', data->'shipping'->>'dubai' from public.admin_settings where id = 1`);
  record("S16", `/admin/settings, read failed then Save pressed: saved "email|dubai rate" (was ${STORE.email}|${SHIPPING.dubai})`, saved || "(blank)");
});

/** Unlocks the seeded memory with its PIN and waits for the message. */
async function unlockMemoryPage(page: Page, tracker: Tracker): Promise<void> {
  await open(page, tracker, `/memory/${TOKENS.aPending}`);
  const pin = page.locator('input[inputmode="numeric"]');
  await pin.fill(PIN);
  await page.click('form:has(input[inputmode="numeric"]) button[type="submit"]');
  await expect(page.getByText("A test memory")).toBeVisible();
  await tracker.settle(page);
}

const pieceLine = (page: Page) => page.getByText(ar("memory_jewellery_piece"));

test("S23 the memory's piece was unpublished", { tag: "@cp6" }, async ({ page }) => {
  sql(`update public.products set is_active = false where id = '${product(1).id}'`);
  const tracker = new Tracker(page);
  await unlockMemoryPage(page, tracker);
  const line = await pieceLine(page).count();
  const skeletons = await page.locator("main .sk").count();
  record("S23", "piece unpublished: piece lines shown", line);
  record("S23", "piece unpublished: placeholders left on screen", skeletons);
  expect(line).toBe(0);
  expect(skeletons).toBe(0);
});

test("S23 the memory's piece name cannot be read", { tag: "@cp6" }, async ({ page }) => {
  await failReads(page, "products");
  const tracker = new Tracker(page);
  await unlockMemoryPage(page, tracker);
  const line = await pieceLine(page).count();
  const skeletons = await page.locator("main .sk").count();
  const message = (await bodyText(page)).includes("A test memory");
  record("S23", "piece name unreadable: the memory still shows", message);
  record("S23", "piece name unreadable: piece lines shown", line);
  record("S23", "piece name unreadable: placeholders left on screen", skeletons);
  expect(message).toBe(true);
  expect(line).toBe(0);
  expect(skeletons).toBe(0);
});
