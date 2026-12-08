import { expect, test, type Page } from "@playwright/test";
import { ar, catalogueReads, failReads, byKey, installClock, open, putInCart, restoreReads, signInCookie, Tracker } from "./support/app";
import { nextButton, payButton, shownTotal, toPayment } from "./support/checkout";
import { sql } from "./support/db";
import { reached } from "./support/env";
import { record } from "./support/record";
import { SHIPPING, USERS, product, reset } from "./support/seed";

// Checkout against a catalogue that changed after the customer put items in the cart.

test.beforeEach(async () => {
  await reset();
});

const newOrders = () => sql(`select count(*) from public.orders where id not like 'HK-E2E-%'`);
const lastTotal = () => Number(sql(`select total from public.orders where id not like 'HK-E2E-%' order by created_at desc limit 1`));
const cartLines = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("mashaer-cart") ?? "{}").state?.items?.length ?? 0);
const cartPrice = (page: Page, id: string) =>
  page.evaluate((pid) => JSON.parse(localStorage.getItem("mashaer-cart") ?? "{}").state?.items?.find((i: { productId: string }) => i.productId === pid)?.price ?? null, id);
const removedToast = (name: string) => ar("checkout_item_removed").replace("{name}", name);
const toastShown = (page: Page, text: string) => page.locator("[data-sonner-toast]", { hasText: text }).first().isVisible();
const deactivate = (n: number) => sql(`update public.products set is_active = false where id = '${product(n).id}'`);

/** Presses pay (from review, if a rejection sent the customer back); after one more rejection, once more. */
async function payWithOneRetry(page: Page, tracker: Tracker): Promise<boolean> {
  if (!(await payButton(page).isVisible())) await nextButton(page).click();
  await payButton(page).click();
  await tracker.settle(page);
  if (newOrders() !== "0") return true;
  if (!(await payButton(page).isVisible())) await nextButton(page).click();
  await payButton(page).click();
  await tracker.settle(page);
  return newOrders() !== "0";
}

test("S17 the price changes while the customer is on checkout", { tag: "@cp5" }, async ({ page, context }) => {
  await signInCookie(context, USERS.a);
  await putInCart(context, [product(3)]);
  const tracker = new Tracker(page);
  await open(page, tracker, "/checkout");
  await toPayment(page, USERS.a);

  sql(`update public.products set price = 350 where id = '${product(3).id}'`);
  await payButton(page).click();
  await tracker.settle(page);
  const placedFirst = newOrders() !== "0";
  record("S17", "price raised to 350 while on checkout: first pay placed the order", placedFirst);

  if (!placedFirst) {
    // A rejection sends the customer back to the review step.
    if (!(await payButton(page).isVisible())) await nextButton(page).click();
    await payButton(page).waitFor();
    record("S17", "after the rejection: total on the pay button", await shownTotal(page));
    await payButton(page).click();
    await tracker.settle(page);
  }
  const placed = newOrders() !== "0";
  record("S17", "price raised to 350 while on checkout: order placed after one retry", placed);
  if (placed) record("S17", "total the server recorded", lastTotal());
  if (reached(5)) {
    expect(placed).toBe(true);
    expect(lastTotal()).toBe(350 + SHIPPING.dubai);
  }
});

test("S17 a price rejection while the catalogue cannot be read keeps the cart", { tag: "@cp5" }, async ({ page, context }) => {
  await signInCookie(context, USERS.a);
  await putInCart(context, [product(3)]);
  const tracker = new Tracker(page);
  await open(page, tracker, "/checkout");
  await toPayment(page, USERS.a);

  sql(`update public.products set price = 350 where id = '${product(3).id}'`);
  await failReads(page, "products");
  await payButton(page).click();
  await tracker.settle(page);
  const failedToast = await toastShown(page, ar("checkout_failed"));
  const lines = await cartLines(page);
  const price = await cartPrice(page, product(3).id);
  record("S17", "price rejection, catalogue unreadable: told the order could not be placed", failedToast);
  record("S17", "price rejection, catalogue unreadable: cart lines kept (of 1)", lines);
  record("S17", `price rejection, catalogue unreadable: cart price (added at ${product(3).price})`, price);
  expect(lines).toBe(1);
  if (reached(5)) {
    expect(failedToast).toBe(true);
    expect(price).toBe(product(3).price);
    expect(newOrders()).toBe("0");
  }
});

test("S18 products in the cart were withdrawn before checkout", { tag: "@cp5" }, async ({ page, context }) => {
  await signInCookie(context, USERS.a);
  // Product 3 gets unpublished and product 7 deleted; product 5 is untouched.
  await putInCart(context, [product(3), product(7), product(5)]);
  deactivate(3);
  sql(`delete from public.products where id = '${product(7).id}'`);
  const tracker = new Tracker(page);
  await open(page, tracker, "/checkout");
  const lines = await cartLines(page);
  const named = (await toastShown(page, removedToast(product(3).ar))) && (await toastShown(page, removedToast(product(7).ar)));
  record("S18", "cart lines on opening checkout (3 were added, 2 are no longer for sale)", lines);
  record("S18", "each removed product is named in a message", named);

  await toPayment(page, USERS.a);
  const placed = await payWithOneRetry(page, tracker);
  record("S18", "an order can be placed (after one retry)", placed);
  if (reached(5)) {
    expect(lines).toBe(1);
    expect(named).toBe(true);
    expect(placed).toBe(true);
    expect(lastTotal()).toBe(product(5).price + SHIPPING.dubai);
  }
});

test("S18 the only product is withdrawn while the customer is paying", { tag: "@cp5" }, async ({ page, context }) => {
  await signInCookie(context, USERS.a);
  await putInCart(context, [product(3)]);
  const tracker = new Tracker(page);
  await open(page, tracker, "/checkout");
  await toPayment(page, USERS.a);

  deactivate(3);
  await payButton(page).click();
  await tracker.settle(page);
  const emptyScreen = await page.getByRole("heading", { name: ar("cart_empty") }).isVisible();
  const named = await toastShown(page, removedToast(product(3).ar));
  record("S18", "only product withdrawn at pay: empty-cart screen shown", emptyScreen);
  record("S18", "only product withdrawn at pay: the product is named in a message", named);
  expect(newOrders()).toBe("0");
  if (reached(5)) {
    expect(emptyScreen).toBe(true);
    expect(named).toBe(true);
    expect(await cartLines(page)).toBe(0);
  }
});

test("S18 one of two products is withdrawn while the customer is paying", { tag: "@cp5" }, async ({ page, context }) => {
  await signInCookie(context, USERS.a);
  await putInCart(context, [product(3), product(5)]);
  const tracker = new Tracker(page);
  await open(page, tracker, "/checkout");
  await toPayment(page, USERS.a);

  deactivate(3);
  await payButton(page).click();
  await tracker.settle(page);
  const named = await toastShown(page, removedToast(product(3).ar));
  const lines = await cartLines(page);
  record("S18", "one of two withdrawn at pay: the product is named in a message", named);
  record("S18", "one of two withdrawn at pay: cart lines left (of 2)", lines);

  const placed = await payWithOneRetry(page, tracker);
  record("S18", "one of two withdrawn at pay: order placed after one retry", placed);
  if (reached(5)) {
    expect(named).toBe(true);
    expect(lines).toBe(1);
    expect(placed).toBe(true);
    expect(lastTotal()).toBe(product(5).price + SHIPPING.dubai);
  }
});

test("S18 a withdrawn product and a new price at the same time", { tag: "@cp5" }, async ({ page, context }) => {
  await signInCookie(context, USERS.a);
  await putInCart(context, [product(3), product(5)]);
  deactivate(3);
  sql(`update public.products set price = 410 where id = '${product(5).id}'`);
  const tracker = new Tracker(page);
  await open(page, tracker, "/checkout");
  const lines = await cartLines(page);
  const price = await cartPrice(page, product(5).id);
  const named = await toastShown(page, removedToast(product(3).ar));
  record("S18", "withdrawn + repriced: cart lines on opening (of 2)", lines);
  record("S18", "withdrawn + repriced: price of the kept line (catalogue says 410)", price);

  await toPayment(page, USERS.a);
  await payButton(page).click();
  await tracker.settle(page);
  const placed = newOrders() !== "0";
  record("S18", "withdrawn + repriced: first pay placed the order", placed);
  if (reached(5)) {
    expect(lines).toBe(1);
    expect(price).toBe(410);
    expect(named).toBe(true);
    expect(placed).toBe(true);
    expect(lastTotal()).toBe(410 + SHIPPING.dubai);
  }
});

test("S18 a failed catalogue read never empties the cart", { tag: "@cp5" }, async ({ page, context }) => {
  await signInCookie(context, USERS.a);
  await putInCart(context, [product(3), product(5)]);
  await failReads(page, "products");
  const tracker = new Tracker(page);
  await open(page, tracker, "/checkout");
  const lines = await cartLines(page);
  record("S18", "catalogue read fails on checkout: cart lines kept (of 2)", lines);
  expect(lines).toBe(2);
});

/** Product page, then the cart drawer's checkout button: a move inside the site. */
async function checkoutFromProductPage(page: Page, tracker: Tracker, waitFirst?: () => Promise<void>) {
  await open(page, tracker, `/product/${product(3).slug}`);
  await page.getByRole("button", { name: ar("add_to_cart") }).click();
  await page.locator(`header button[aria-label="${ar("nav_cart")}"]`).click();
  await waitFirst?.();
  const mark = tracker.mark();
  await page.getByRole("button", { name: new RegExp(ar("cart_checkout")) }).click();
  await page.waitForURL("**/checkout");
  await tracker.settle(page);
  return tracker.since(mark);
}

const settingsReads = (calls: ReturnType<Tracker["since"]>) => calls.filter((call) => call.key === "GET admin_settings").length;

test("S19 checkout opened from inside the site re-reads the catalogue and settings", { tag: "@cp5" }, async ({ page, context }) => {
  await installClock(page);
  await signInCookie(context, USERS.a);
  const tracker = new Tracker(page);
  // Past the 10 s window in which a read counts as checkout's own.
  const calls = await checkoutFromProductPage(page, tracker, () => page.clock.fastForward("00:11"));
  record("S19", "client-side move to /checkout, data 11 s old: catalogue requests", catalogueReads(calls), byKey(calls, "data"));
  record("S19", "client-side move to /checkout, data 11 s old: settings requests", settingsReads(calls));
  if (reached(5)) {
    expect(catalogueReads(calls)).toBe(3);
    expect(settingsReads(calls)).toBe(1);
  }
});

test("S19 checkout opened right after a read does not read again", { tag: "@cp5" }, async ({ page, context }) => {
  await signInCookie(context, USERS.a);
  const tracker = new Tracker(page);
  const calls = await checkoutFromProductPage(page, tracker);
  record("S19", "client-side move to /checkout, data under 10 s old: catalogue requests", catalogueReads(calls), byKey(calls, "data"));
  record("S19", "client-side move to /checkout, data under 10 s old: settings requests", settingsReads(calls));
  expect(catalogueReads(calls)).toBe(0);
  expect(settingsReads(calls)).toBe(0);
});

test("S19 a full page load of checkout reads the catalogue and settings once", { tag: "@cp5" }, async ({ page, context }) => {
  await signInCookie(context, USERS.a);
  await putInCart(context, [product(3)]);
  const tracker = new Tracker(page);
  await open(page, tracker, "/checkout");
  record("S19", "full load of /checkout: catalogue requests", catalogueReads(tracker.calls), byKey(tracker.calls, "data"));
  record("S19", "full load of /checkout: settings requests", settingsReads(tracker.calls));
  expect(catalogueReads(tracker.calls)).toBe(3);
  expect(settingsReads(tracker.calls)).toBe(1);
});

test("S18 unreadable on opening, then the pay rejection removes the withdrawn product", { tag: "@cp5" }, async ({ page, context }) => {
  await signInCookie(context, USERS.a);
  await putInCart(context, [product(3), product(5)]);
  deactivate(3);
  const tracker = new Tracker(page);
  await failReads(page, "products");
  await open(page, tracker, "/checkout");
  const keptWhileFailing = await cartLines(page);
  record("S18", "catalogue unreadable on open: cart lines kept (of 2)", keptWhileFailing);
  expect(keptWhileFailing).toBe(2);

  await restoreReads(page, "products");
  await toPayment(page, USERS.a);
  const placed = await payWithOneRetry(page, tracker);
  const named = await toastShown(page, removedToast(product(3).ar));
  record("S18", "readable again at pay: the withdrawn product is named in a message", named);
  record("S18", "readable again at pay: order placed after one retry", placed);
  if (reached(5)) {
    expect(placed).toBe(true);
    expect(lastTotal()).toBe(product(5).price + SHIPPING.dubai);
  }
});
