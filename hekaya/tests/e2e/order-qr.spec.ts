import { expect, test, type Page } from "@playwright/test";
import { ar, open, putInCart, signInCookie, Tracker } from "./support/app";
import { fillAddress, nextButton, payButton } from "./support/checkout";
import { sql } from "./support/db";
import { ANON_KEY, SUPABASE_URL } from "./support/env";
import { ORDERS, TOKENS, USERS, product, reset } from "./support/seed";

// The QR is optional at checkout, and an order placed without it can gain one later.

test.beforeEach(async () => {
  await reset();
});

const placed = () => sql(`select qr_choice || '|' || cardinality(qr_tokens) from public.orders where id not like 'HK-E2E-%'`);
const tokens = (id: string) => Number(sql(`select cardinality(qr_tokens) from public.orders where id = '${id}'`));
const withoutQr = (id: string, status = "pending") =>
  sql(`update public.orders set qr_choice = 'none', qr_tokens = '{}', qr_token_labels = '{}', qr_token_product_ids = '{}', status = '${status}' where id = '${id}'`);

async function toReview(page: Page) {
  const tracker = new Tracker(page);
  await open(page, tracker, "/checkout");
  await fillAddress(page, USERS.a);
  await nextButton(page).click();
  await page.getByText(ar("qr_yes"), { exact: true }).waitFor();
}

async function pay(page: Page) {
  await nextButton(page).click();
  await payButton(page).click();
  await page.waitForURL("**/order-confirmation/**");
}

async function addQrAs(email: string | null, id: string, choice = "per_order"): Promise<number> {
  let bearer = ANON_KEY;
  if (email) {
    const login = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: ANON_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: "Test-pass-12345" }),
    });
    bearer = ((await login.json()) as { access_token: string }).access_token;
  }
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/add_order_qr`, {
    method: "POST",
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_order_id: id, p_qr_choice: choice }),
  });
  return response.status;
}

test("one piece: QR is chosen from the start and shown after the order", async ({ page, context }) => {
  await signInCookie(context, USERS.a);
  await putInCart(context, [product(3)]);
  await toReview(page);
  await expect(page.locator('input[name="qr"]').first()).toBeChecked();
  await expect(page.locator('input[name="qr-scope"]')).toHaveCount(0);
  await pay(page);
  await expect(page.locator('img[alt="QR"]')).toHaveCount(1);
  expect(placed()).toBe("per_order|1");
});

test("two pieces: one code per piece", async ({ page, context }) => {
  await signInCookie(context, USERS.a);
  await putInCart(context, [product(3), product(5)]);
  await toReview(page);
  await page.getByText("رمز QR لكل قطعة").click();
  await pay(page);
  await expect(page.locator('img[alt="QR"]')).toHaveCount(2);
  expect(placed()).toBe("per_piece|2");
  expect(sql(`select array_to_string(qr_token_labels, ',') from public.orders where id not like 'HK-E2E-%'`)).toBe(`${product(3).ar},${product(5).ar}`);
});

test("without QR, then the customer adds it from the order page", async ({ page, context }) => {
  await signInCookie(context, USERS.a);
  await putInCart(context, [product(3)]);
  await toReview(page);
  await page.getByText(ar("qr_no"), { exact: true }).click();
  await pay(page);
  await expect(page.getByText(ar("qr_add_title"))).toBeVisible();
  await expect(page.locator('img[alt="QR"]')).toHaveCount(0);
  expect(placed()).toBe("none|0");
  // The next order starts with QR again.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("mashaer-cart") ?? "{}").state.qrChoice)).toBe("per_order");

  await page.getByRole("button", { name: ar("qr_add_free") }).click();
  await expect(page.locator('img[alt="QR"]')).toHaveCount(1);
  await expect(page.getByText(ar("qr_add_title"))).toHaveCount(0);
  expect(placed()).toBe("per_order|1");
});

test("the admin adds the QR to a delivered order of two pieces", async ({ page, context }) => {
  withoutQr(ORDERS.aDelivered, "delivered");
  await signInCookie(context, USERS.admin);
  const tracker = new Tracker(page);
  await open(page, tracker, "/admin/orders");
  await page.getByRole("row", { name: new RegExp(ORDERS.aDelivered) }).getByRole("button", { name: ar("view") }).click();
  await page.getByRole("button", { name: ar("qr_per_piece") }).click();
  await expect(page.locator('a[href^="/memory/"]')).toHaveCount(2);
  expect(tokens(ORDERS.aDelivered)).toBe(2);
});

test("a cancelled order offers no QR", async ({ page, context }) => {
  withoutQr(ORDERS.aPending, "cancelled");
  await signInCookie(context, USERS.a);
  const tracker = new Tracker(page);
  await open(page, tracker, `/order-confirmation/${ORDERS.aPending}`);
  await expect(page.getByText(ORDERS.aPending)).toBeVisible();
  await expect(page.getByRole("button", { name: ar("qr_add_free") })).toHaveCount(0);
  expect(await addQrAs(USERS.a, ORDERS.aPending)).toBe(400);
  expect(tokens(ORDERS.aPending)).toBe(0);
});

test("only the buyer or an admin adds a QR, and existing codes never change", async () => {
  withoutQr(ORDERS.b);
  expect(await addQrAs(null, ORDERS.b)).toBe(400);
  expect(await addQrAs(USERS.a, ORDERS.b)).toBe(400);
  expect(await addQrAs(USERS.b, ORDERS.b, "none")).toBe(400);
  expect(tokens(ORDERS.b)).toBe(0);
  await Promise.all([addQrAs(USERS.b, ORDERS.b), addQrAs(USERS.admin, ORDERS.b)]);
  expect(tokens(ORDERS.b)).toBe(1);

  expect(await addQrAs(USERS.a, ORDERS.aPending)).toBe(204);
  expect(sql(`select qr_tokens[1] from public.orders where id = '${ORDERS.aPending}'`)).toBe(TOKENS.aPending);
});
