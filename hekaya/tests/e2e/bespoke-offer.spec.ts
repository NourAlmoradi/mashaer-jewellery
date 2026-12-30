import path from "node:path";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { ar, open, setTabVisible, signInCookie, Tracker } from "./support/app";
import { amount, fillAddress, nextButton, payButton, toPayment } from "./support/checkout";
import { sql } from "./support/db";
import { ANON_KEY, SUPABASE_URL } from "./support/env";
import { ORDERS, PASSWORD, USERS, addCustomRequests, reset } from "./support/seed";

// A bespoke request gets a private 24-hour offer that the customer buys like a product.

test.beforeEach(async () => {
  await reset();
  addCustomRequests(1, "Offer");
});

const PHOTO = path.resolve(__dirname, "../../public/necklaces.png");
const requestId = () => sql(`select id from public.contact_messages where name = 'Offer 01'`);
const offerField = (column: string) => sql(`select ${column} from public.bespoke_offers`);

/** The version an up-to-date admin form would send; null when there is no offer. */
const offerVersion = () => sql("select private.offer_version(o) from public.bespoke_offers o") || null;

/** An open offer of 900 AED for the seeded request. Its photo is not in storage. */
function makeOffer(): string {
  return sql(`insert into public.bespoke_offers (request_id, name, price, image, expires_at)
    values ('${requestId()}', '{"ar":"قلادة خاصة","en":"Bespoke Necklace"}', 900, 'offers/none.jpg', now() + interval '24 hours')
    returning token`).split("\n")[0];
}

async function rpc(email: string | null, name: string, body: object): Promise<{ status: number; data: unknown }> {
  let bearer = ANON_KEY;
  if (email) {
    const login = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: ANON_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: PASSWORD }),
    });
    bearer = ((await login.json()) as { access_token: string }).access_token;
  }
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, data: text ? JSON.parse(text) : null };
}

const order = (email: string, token: string, price = 900, qty = 1, lines = 1) =>
  rpc(email, "place_order", {
    p_customer_name: "Test",
    p_email: email,
    p_items: Array.from({ length: lines }, () => ({ offer_token: token, name: { ar: "قلادة خاصة", en: "Bespoke Necklace" }, qty, price, variation_label: null })),
    p_qr_choice: "per_piece",
    p_shipping_address: { emirate: "dubai" },
    p_payment_method: "card",
  });

const buyButton = (page: Page) => page.getByRole("button", { name: "شراء", exact: true });

async function openAs(context: BrowserContext, email: string | null, url: string): Promise<Page> {
  if (email) await signInCookie(context, email);
  const page = await context.newPage();
  await open(page, new Tracker(page), url);
  return page;
}

test("the admin makes the offer and the customer buys it with a QR", async ({ context, browser }) => {
  const admin = await openAs(context, USERS.admin, "/admin/custom-requests");
  const panel = admin.getByRole("region", { name: "عرض الشراء" });
  await panel.locator('input[type="file"]').setInputFiles(PHOTO);
  await expect(panel.getByAltText("صورة العرض")).toBeVisible();
  await panel.locator('input[type="number"]').fill("1250.50");
  await panel.locator("textarea").fill("ذهب 18 قيراط");
  await panel.getByRole("button", { name: "إنشاء عرض لمدة 24 ساعة" }).click();
  await expect(panel.getByText(/متاح للشراء/)).toBeVisible();
  const token = offerField("token");
  expect(await panel.getByRole("link", { name: "إرسال العرض على واتساب" }).getAttribute("href")).toContain(encodeURIComponent(`/bespoke/offer/${token}`));
  expect(sql(`select message::jsonb->>'status' from public.contact_messages where name = 'Offer 01'`)).toBe("quoted");

  const customer = await browser.newContext({ bypassCSP: true, locale: "ar-AE" });
  const page = await openAs(customer, USERS.a, `/bespoke/offer/${token}`);
  await expect(page.getByText(/الوقت المتبقي للعرض: (24|23) ساعة/)).toBeVisible();
  const photo = page.getByAltText("قلادة خاصة");
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await buyButton(page).click();
  await page.waitForURL("**/checkout");
  await fillAddress(page, USERS.a);
  await nextButton(page).click();
  await page.getByText(ar("qr_yes"), { exact: true }).waitFor();
  await nextButton(page).click();
  await payButton(page).click();
  await page.waitForURL("**/order-confirmation/**");
  await expect(page.locator('img[alt="QR"]')).toHaveCount(1);
  expect(sql(`select i.price || '|' || (i.product_id is null) || '|' || o.subtotal from public.order_items i join public.orders o on o.id = i.order_id where o.id = '${offerField("order_id")}'`)).toBe("1250.50|true|1250.50");

  await open(page, new Tracker(page), `/bespoke/offer/${token}`);
  await expect(page.getByRole("link", { name: "عرض الطلب" })).toBeVisible();
  await expect(buyButton(page)).toHaveCount(0);
  await customer.close();

  await admin.reload();
  await expect(panel.getByText("تم الشراء")).toBeVisible();
  await expect(admin.getByLabel("حالة الطلب")).toHaveValue("production");
});

test("an expired offer cannot be bought and leaves the cart", async ({ context }) => {
  const token = makeOffer();
  const page = await openAs(context, null, `/bespoke/offer/${token}`);
  await buyButton(page).click();
  await page.waitForURL("**/account?redirect=/checkout");
  sql(`update public.bespoke_offers set expires_at = now() - interval '1 minute'`);
  await open(page, new Tracker(page), "/checkout");
  await expect(page.getByText(/لم يعد متاحًا/)).toBeVisible();
  await expect(page.getByText(ar("cart_empty"))).toBeVisible();
  await open(page, new Tracker(page), `/bespoke/offer/${token}`);
  await expect(page.getByText("انتهت مدة العرض")).toBeVisible();
  await expect(buyButton(page)).toHaveCount(0);
  expect((await order(USERS.a, token)).status).toBe(400);
});

test("a page left open turns to expired by itself", async ({ context }) => {
  const token = makeOffer();
  sql(`update public.bespoke_offers set expires_at = now() + interval '12 seconds'`);
  const page = await openAs(context, null, `/bespoke/offer/${token}`);
  await expect(page.getByText("انتهت مدة العرض")).toBeVisible({ timeout: 30_000 });
});

test("a renewal with a new price reaches a customer already paying", async ({ context }) => {
  const token = makeOffer();
  const page = await openAs(context, USERS.a, `/bespoke/offer/${token}`);
  await buyButton(page).click();
  // Buying again from the same page keeps one piece in the cart.
  await page.waitForURL("**/checkout");
  await page.goBack();
  await buyButton(page).click();
  await page.waitForURL("**/checkout");
  await toPayment(page, USERS.a);
  expect(amount((await payButton(page).innerText()).replace(ar("pay_now"), ""))).toBe(905);
  expect((await rpc(USERS.admin, "save_bespoke_offer", { p_request_id: requestId(), p_name: { ar: "قلادة خاصة", en: "Bespoke Necklace" }, p_price: 950, p_details: "", p_version: offerVersion() })).status).toBe(200);
  await payButton(page).click();
  await expect(page.getByText(ar("checkout_offer_changed"))).toBeInViewport();
  expect(sql("select count(*) from public.orders where id not like 'HK-E2E-%'")).toBe("0");
  await nextButton(page).click();
  await payButton(page).click();
  await page.waitForURL("**/order-confirmation/**");
  expect(sql("select subtotal from public.orders where id not like 'HK-E2E-%'")).toBe("950.00");
});

test("new details at the same price are reviewed before paying, and a plain renewal interrupts nobody", async ({ context }) => {
  const token = makeOffer();
  sql(`update public.bespoke_offers set details = 'ذهب 18، مقاس 45'`);
  const page = await openAs(context, USERS.a, `/bespoke/offer/${token}`);
  await buyButton(page).click();
  await page.waitForURL("**/checkout");
  await fillAddress(page, USERS.a);
  await nextButton(page).click();
  await expect(page.getByText("ذهب 18، مقاس 45")).toBeVisible();
  await nextButton(page).click();

  const renew = () => rpc(USERS.admin, "save_bespoke_offer", { ...renewal(), p_details: "فضة، مقاس 40" });
  expect((await renew()).status).toBe(200);
  await payButton(page).click();
  await expect(page.getByText(ar("checkout_offer_changed"))).toBeInViewport();
  await expect(page.getByText("فضة، مقاس 40")).toBeInViewport();
  expect(sql("select count(*) from public.orders where id not like 'HK-E2E-%'")).toBe("0");

  expect((await renew()).status).toBe(200);
  await nextButton(page).click();
  await payButton(page).click();
  await page.waitForURL("**/order-confirmation/**");
});

test("a change request pauses the offer until the admin saves it again", async ({ context, browser }) => {
  const token = makeOffer();
  const page = await openAs(context, USERS.a, `/bespoke/offer/${token}`);
  await page.getByRole("button", { name: "أريد تعديلًا" }).click();
  await page.getByLabel("ما التعديل الذي تريده؟").fill("السلسلة أطول <b>قليلًا</b>");
  await page.getByRole("button", { name: "إرسال التعديل" }).click();
  await expect(page.getByRole("heading", { name: "وصلنا طلب التعديل" })).toBeVisible();
  await expect(buyButton(page)).toHaveCount(0);
  expect((await order(USERS.a, token)).status).toBe(400);

  const adminContext = await browser.newContext({ bypassCSP: true, locale: "ar-AE" });
  const admin = await openAs(adminContext, USERS.admin, "/admin/custom-requests");
  const panel = admin.getByRole("region", { name: "عرض الشراء" });
  await expect(panel.getByText("السلسلة أطول <b>قليلًا</b>")).toBeVisible();
  await panel.locator('input[type="number"]').fill("990");
  await panel.getByRole("button", { name: "حفظ وتجديد 24 ساعة" }).click();
  await expect(panel.getByText(/متاح للشراء/)).toBeVisible();
  await adminContext.close();

  expect(offerField("token")).toBe(token);
  await page.reload();
  await expect(buyButton(page)).toBeVisible();
  await expect(page.getByText(/990/)).toBeVisible();
});

test("the offer shows in the account of the first customer who opened it", async ({ context }) => {
  const token = makeOffer();
  await rpc(USERS.admin, "get_bespoke_offer", { p_token: token });
  expect(offerField("user_id is null")).toBe("t");
  const page = await openAs(context, USERS.a, `/bespoke/offer/${token}`);
  await expect(buyButton(page)).toBeVisible();
  await rpc(USERS.b, "get_bespoke_offer", { p_token: token });
  await open(page, new Tracker(page), "/account");
  await expect(page.getByText("عروضي الخاصة")).toBeVisible();
  await page.getByRole("button", { name: ar("my_addresses") }).first().click();
  await expect(page.getByText("عروضي الخاصة")).toBeHidden();
  expect((await rpc(USERS.b, "my_bespoke_offers", {})).data).toEqual([]);
  expect((await order(USERS.a, token)).status).toBe(200);
  expect((await rpc(USERS.a, "my_bespoke_offers", {})).data).toEqual([]);
});

test("one offer sells once, at its price, and a cancelled order lets the admin renew it", async () => {
  const token = makeOffer();
  expect((await order(USERS.a, token, 1)).status).toBe(400);
  expect((await order(USERS.a, token, 900, 2)).status).toBe(400);
  expect((await order(USERS.a, token, 900, 1, 2)).status).toBe(400);
  expect(offerField("bought_at is null")).toBe("t");
  const both = await Promise.all([order(USERS.a, token), order(USERS.b, token)]);
  expect(both.map((r) => r.status).sort()).toEqual([200, 400]);

  expect((await rpc(USERS.admin, "save_bespoke_offer", renewal())).status).toBe(400);
  sql(`update public.orders set status = 'cancelled' where id = '${offerField("order_id")}'`);
  expect((await order(USERS.a, token)).status).toBe(400);
  expect((await rpc(USERS.admin, "save_bespoke_offer", renewal())).status).toBe(200);
  expect((await order(USERS.a, token)).status).toBe(200);
});

test("strangers cannot list, create or read offers without the link", async ({ context }) => {
  const token = makeOffer();
  const save = { p_request_id: requestId(), p_name: { ar: "x", en: "x" }, p_price: 1, p_details: "" };
  for (const who of [null, USERS.a]) {
    expect((await rpc(who, "admin_bespoke_offers", { p_request_ids: [requestId()] })).status).toBe(400);
    expect((await rpc(who, "save_bespoke_offer", save)).status).toBe(400);
    expect((await rpc(who, "my_bespoke_offers", {})).data).toEqual([]);
  }
  const table = await fetch(`${SUPABASE_URL}/rest/v1/bespoke_offers?select=token`, { headers: { apikey: ANON_KEY } });
  expect(table.ok ? await table.json() : []).toEqual([]);

  const page = await openAs(context, USERS.a, `/bespoke/offer/${"0".repeat(32)}`);
  await expect(page.getByText("لم نجد هذا العرض")).toBeVisible();
  expect((await page.request.get(`/api/bespoke/offer/${"0".repeat(32)}/image`)).status()).toBe(404);
  expect((await page.request.post("/api/admin/custom-requests/offer", { multipart: { id: requestId(), price: "1" } })).status()).toBe(403);
  expect((await page.request.post(`/api/bespoke/offer/${token}/change`, { data: { note: " " } })).status()).toBe(400);

  // The added-QR alert answers only to the buyer. Email is off locally, so the answer is ok: false.
  const alert = (orderId: string) => page.request.post("/api/email/order-qr", { data: { orderId } });
  expect((await alert(ORDERS.b)).status()).toBe(404);
  expect((await alert(ORDERS.aPending)).status()).toBe(200);
});

const renewal = (price = 900) => ({ p_request_id: requestId(), p_name: { ar: "قلادة خاصة", en: "Bespoke Necklace" }, p_price: price, p_details: "", p_version: offerVersion() });

test("after the purchase the admin still sees what to make", async ({ context }) => {
  const token = makeOffer();
  sql(`update public.bespoke_offers set details = 'ذهب 18، مقاس 45'`);
  expect((await order(USERS.a, token)).status).toBe(200);
  const admin = await openAs(context, USERS.admin, "/admin/custom-requests");
  const panel = admin.getByRole("region", { name: "عرض الشراء" });
  await expect(panel.getByText("تم الشراء")).toBeVisible();
  await expect(panel.getByText("ذهب 18، مقاس 45")).toBeVisible();
  await expect(panel.getByAltText("صورة العرض")).toHaveCount(1);
  await expect(panel.locator("form")).toHaveCount(0);
});

test("the WhatsApp message gives the time that is really left", async ({ context }) => {
  makeOffer();
  sql(`update public.bespoke_offers set expires_at = now() + interval '3 hours 30 seconds'`);
  const admin = await openAs(context, USERS.admin, "/admin/custom-requests");
  const panel = admin.getByRole("region", { name: "عرض الشراء" });
  const href = decodeURIComponent((await panel.getByRole("link", { name: "إرسال العرض على واتساب" }).getAttribute("href")) ?? "");
  expect(href).toContain("3 ساعات");
  expect(href).not.toContain("24");
});

test("a request the admin sent for a customer goes to the customer's account", async () => {
  sql(`update public.contact_messages set user_id = (select id from auth.users where email = '${USERS.admin}') where name = 'Offer 01'`);
  // A first save needs a photo path, which the route provides.
  expect((await rpc(USERS.admin, "save_bespoke_offer", { ...renewal(), p_image: "offers/none.jpg" })).status).toBe(200);
  await rpc(USERS.a, "get_bespoke_offer", { p_token: offerField("token") });
  expect((await rpc(USERS.a, "my_bespoke_offers", {})).data).toHaveLength(1);
  expect((await rpc(USERS.admin, "my_bespoke_offers", {})).data).toEqual([]);
});

test("an offer whose cancelled order was deleted with the account can be renewed", async ({ context }) => {
  const token = makeOffer();
  expect((await order(USERS.a, token)).status).toBe(200);
  const id = offerField("order_id");
  sql(`update public.orders set status = 'cancelled' where id = '${id}'`);
  sql(`delete from public.orders where id = '${id}'`);
  const admin = await openAs(context, USERS.admin, "/admin/custom-requests");
  const panel = admin.getByRole("region", { name: "عرض الشراء" });
  await panel.getByRole("button", { name: "حفظ وتجديد 24 ساعة" }).click();
  await expect(panel.getByText(/متاح للشراء/)).toBeVisible();
  expect((await order(USERS.b, token)).status).toBe(200);
});

test("the admin stops an offer, and cannot stop a bought one", async ({ context }) => {
  const token = makeOffer();
  const admin = await openAs(context, USERS.admin, "/admin/custom-requests");
  const panel = admin.getByRole("region", { name: "عرض الشراء" });
  await panel.getByRole("button", { name: "إيقاف العرض" }).click();
  await expect(panel.getByText("انتهى", { exact: true })).toBeVisible();
  await expect(panel.getByRole("button", { name: "إيقاف العرض" })).toHaveCount(0);
  expect((await order(USERS.a, token)).status).toBe(400);

  expect((await rpc(USERS.admin, "save_bespoke_offer", renewal())).status).toBe(200);
  for (const who of [null, USERS.a]) expect((await rpc(who, "stop_bespoke_offer", { p_request_id: requestId() })).status).toBe(400);
  expect((await order(USERS.a, token)).status).toBe(200);
  const stopped = await rpc(USERS.admin, "stop_bespoke_offer", { p_request_id: requestId() });
  expect((stopped.data as { state: string }).state).toBe("bought");
});

test("a price another admin saved replaces the old one in an open form", async ({ context }) => {
  makeOffer();
  const admin = await openAs(context, USERS.admin, "/admin/custom-requests");
  const price = admin.getByRole("region", { name: "عرض الشراء" }).locator('input[type="number"]');
  await expect(price).toHaveValue("900");
  expect((await rpc(USERS.admin, "save_bespoke_offer", renewal(950))).status).toBe(200);
  await setTabVisible(admin, false);
  await setTabVisible(admin, true);
  await expect(price).toHaveValue("950");
});

test("saving an offer keeps the same customer open when the filter no longer matches", async ({ context }) => {
  addCustomRequests(1, "Second");
  const admin = await openAs(context, USERS.admin, "/admin/custom-requests");
  const name = admin.locator("article h2");
  await admin.getByLabel("تصفية حسب الحالة").selectOption("new");
  const customer = await name.innerText();
  const panel = admin.getByRole("region", { name: "عرض الشراء" });
  await panel.locator('input[type="file"]').setInputFiles(PHOTO);
  await panel.locator('input[type="number"]').fill("900");
  await panel.getByRole("button", { name: "إنشاء عرض لمدة 24 ساعة" }).click();
  await expect(panel.getByText(/متاح للشراء/)).toBeVisible();
  await expect(name).toHaveText(customer);

  // Narrowing the list by hand still opens a request that matches.
  await admin.getByLabel("ابحث في الطلبات").fill(customer === "Offer 01" ? "Second" : "Offer");
  await expect(name).not.toHaveText(customer);
});

test("a save from an outdated form is refused and shows what changed", async ({ context, browser }) => {
  const token = makeOffer();
  const admin = await openAs(context, USERS.admin, "/admin/custom-requests");
  const panel = admin.getByRole("region", { name: "عرض الشراء" });
  const price = panel.locator('input[type="number"]');
  const save = panel.getByRole("button", { name: "حفظ وتجديد 24 ساعة" });
  await price.fill("870");

  const customer = await browser.newContext({ bypassCSP: true, locale: "ar-AE" });
  const page = await openAs(customer, USERS.a, `/bespoke/offer/${token}`);
  await page.getByRole("button", { name: "أريد تعديلًا" }).click();
  await page.getByLabel("ما التعديل الذي تريده؟").fill("سلسلة أطول");
  await page.getByRole("button", { name: "إرسال التعديل" }).click();
  await expect(page.getByRole("heading", { name: "وصلنا طلب التعديل" })).toBeVisible();
  await customer.close();

  await save.click();
  await expect(panel.getByText("سلسلة أطول")).toBeVisible();
  expect(offerField("change_note || '|' || price")).toBe("سلسلة أطول|900.00");
  // What the admin typed stays, and the second save goes through.
  await expect(price).toHaveValue("870");
  await save.click();
  await expect(panel.getByText(/متاح للشراء/)).toBeVisible();
  expect(offerField("change_note is null and price = 870")).toBe("t");

  // Another admin's price is not overwritten unseen either.
  expect((await rpc(USERS.admin, "save_bespoke_offer", renewal(950))).status).toBe(200);
  await save.click();
  await expect(price).toHaveValue("950");
  expect(offerField("price")).toBe("950.00");
});

test("refreshing a filter with no results opens no request", async ({ context }) => {
  const admin = await openAs(context, USERS.admin, "/admin/custom-requests");
  await expect(admin.locator("article h2")).toHaveText("Offer 01");
  await admin.getByLabel("تصفية حسب الحالة").selectOption("completed");
  await expect(admin.locator("article")).toHaveCount(0);
  const answer = admin.waitForResponse(/custom-requests\?page=0/);
  await admin.getByRole("button", { name: "تحديث", exact: true }).click();
  await answer;
  await expect(admin.getByRole("button", { name: "تحديث", exact: true })).toBeEnabled();
  await expect(admin.getByText("لا توجد نتائج مطابقة.")).toBeVisible();
  await expect(admin.locator("article")).toHaveCount(0);
});

test("an order shows what the bespoke piece is, with a link to its request", async ({ context }) => {
  const token = makeOffer();
  sql(`update public.bespoke_offers set details = 'ذهب 18، مقاس 45'`);
  expect((await order(USERS.a, token)).status).toBe(200);
  // A newer request, so the link has to open the right one rather than the first.
  addCustomRequests(1, "Newer");
  const admin = await openAs(context, USERS.admin, "/admin/orders");
  await admin.getByRole("row", { name: new RegExp(offerField("order_id")) }).getByRole("button", { name: ar("view") }).click();
  await expect(admin.getByText("ذهب 18، مقاس 45")).toBeVisible();
  await admin.getByRole("link", { name: "فتح طلب التصميم" }).click();
  await expect(admin.locator("article h2")).toHaveText("Offer 01");
  for (const who of [null, USERS.a]) expect((await rpc(who, "admin_order_offers", { p_order_id: offerField("order_id") })).status).toBe(400);
});
