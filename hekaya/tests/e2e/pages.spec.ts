import { expect, test, type Page } from "@playwright/test";
import { ar, bodyText, byKey, catalogueReads, count, open, putInCart, signInCookie, Tracker, type Call } from "./support/app";
import { authUserHits } from "./support/db";
import { BASE_URL, reached } from "./support/env";
import { record } from "./support/record";
import { ORDERS, PIN, TOKENS, USERS, product, reset } from "./support/seed";
import { SPLASH_OFF } from "./support/splash";

// Opening pages: what each one asks Supabase for, and what it shows.

test.beforeAll(async () => {
  await reset();
});

test("S01 a visitor opens the public pages", async ({ page }) => {
  const tracker = new Tracker(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 200)));
  page.on("response", (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${new URL(response.url()).pathname}`);
  });

  const pages: [label: string, path: string][] = [
    ["/", "/"],
    ["/products", "/products"],
    ["/collections", "/collections"],
    ["/product/<slug>", `/product/${product(1).slug}`],
    ["/about", "/about"],
    ["/contact", "/contact"],
    ["/memory/<token> (PIN screen)", `/memory/${TOKENS.aPending}`],
  ];
  for (const [label, path] of pages) {
    const mark = tracker.mark();
    const response = await open(page, tracker, path);
    expect(response?.status(), label).toBe(200);
    const calls = tracker.since(mark);
    record("S01", `visitor opens ${label}: data and auth requests`, count(calls, "data", "auth"), byKey(calls, "data", "auth"));
    record("S01", `visitor opens ${label}: files from Supabase storage`, count(calls, "storage"));
  }
  record("S01", "page errors and failed responses over the 7 pages", errors.length, errors);
});

test("S02 customer A opens their pages", async ({ page, context }) => {
  await signInCookie(context, USERS.a);
  await putInCart(context, [product(3)]);
  const tracker = new Tracker(page);
  const started = new Date(Date.now() - 1000);

  const shows: Record<string, string> = {
    "/": ar("brand"),
    "/account": ORDERS.aPending,
    "/my-memories": "Memory of A",
    "/checkout": product(3).ar,
  };
  for (const [path, expected] of Object.entries(shows)) {
    const mark = tracker.mark();
    const response = await open(page, tracker, path);
    expect(response?.status(), path).toBe(200);
    expect(await bodyText(page), `${path} shows its data`).toContain(expected);
    const calls = tracker.since(mark);
    record("S02", `customer opens ${path}: data and auth requests`, count(calls, "data", "auth"), byKey(calls, "data", "auth"));
  }

  await page.waitForTimeout(700);
  const browserUserCalls = tracker.calls.filter((call) => call.key === "GET auth/user").length;
  const allUserCalls = authUserHits(started);
  record("S02", "4 page loads: GET /user calls made by the browser", browserUserCalls);
  record("S02", "4 page loads: GET /user calls made by the server", allUserCalls - browserUserCalls);
});

test("S02 auth calls for five plain page loads, signed in", { tag: "@cp4" }, async ({ page, context }) => {
  await signInCookie(context, USERS.a);
  const tracker = new Tracker(page);
  const started = new Date(Date.now() - 1000);
  for (const path of ["/about", "/contact", "/policies", "/about", "/contact"]) {
    await open(page, tracker, path);
  }
  await page.waitForTimeout(700);
  const total = authUserHits(started);
  record("S02", "5 page loads (/about, /contact, /policies, /about, /contact): GET /user calls on the auth server", total);
  if (reached(4)) expect(total).toBeLessThanOrEqual(6);
});

const cartButton = (page: Page) => page.locator(`header button[aria-label="${ar("nav_cart")}"]`);
const closeDrawer = (page: Page) => page.locator('aside button[aria-label="Close"]').click();
/** The whole catalogue is always read as three requests; collections stands for one whole read. */
const wholeCatalogueReads = (calls: Call[]) => calls.filter((call) => call.key === "GET collections").length;
const productReads = (calls: Call[]) => calls.filter((call) => call.key === "GET products").length;

test("S22 the cart drawer and the catalogue", { tag: "@cp6" }, async ({ page, context }) => {
  await putInCart(context, [product(1)]);
  const tracker = new Tracker(page);
  await open(page, tracker, "/about");
  const closed = catalogueReads(tracker.calls);
  record("S22", "/about with an item in the cart, drawer closed: catalogue requests", closed, byKey(tracker.calls, "data"));
  if (reached(6)) expect(closed).toBe(0);

  let mark = tracker.mark();
  await cartButton(page).click();
  const photo = page.locator("aside img").first();
  await expect(photo).toBeVisible();
  await tracker.settle(page);
  const opened = catalogueReads(tracker.since(mark));
  record("S22", "opening the drawer: catalogue requests", opened);
  expect(await photo.getAttribute("src"), "the drawer shows the product photo").toContain("necklaces");
  if (reached(6)) expect(opened).toBe(3);

  await closeDrawer(page);
  mark = tracker.mark();
  await cartButton(page).click();
  await expect(photo).toBeVisible();
  await tracker.settle(page);
  const reopened = catalogueReads(tracker.since(mark));
  record("S22", "opening the drawer a second time: catalogue requests", reopened);
  expect(reopened).toBe(0);
});

test("S22 an empty cart drawer reads nothing", { tag: "@cp6" }, async ({ page }) => {
  const tracker = new Tracker(page);
  await open(page, tracker, "/about");
  const mark = tracker.mark();
  await cartButton(page).click();
  await expect(page.getByRole("heading", { name: ar("cart_empty") })).toBeVisible();
  await tracker.settle(page);
  const reads = catalogueReads(tracker.calls);
  record("S22", "/about, empty cart, drawer opened: catalogue requests (page load and drawer)", reads);
  record("S22", "opening an empty drawer: catalogue requests", catalogueReads(tracker.since(mark)));
  if (reached(6)) expect(reads).toBe(0);
});

test("S22 the drawer on a page that already has the catalogue reads nothing more", { tag: "@cp6" }, async ({ page, context }) => {
  await putInCart(context, [product(1)]);
  const tracker = new Tracker(page);
  await open(page, tracker, "/products");
  const mark = tracker.mark();
  await cartButton(page).click();
  await expect(page.locator("aside img").first()).toBeVisible();
  await tracker.settle(page);
  const reads = catalogueReads(tracker.since(mark));
  record("S22", "/products, opening the drawer: catalogue requests", reads);
  expect(reads).toBe(0);
});

test("S22 a visitor's /about and the memory PIN screen", { tag: "@cp6" }, async ({ page }) => {
  const tracker = new Tracker(page);
  await open(page, tracker, "/about");
  const about = count(tracker.calls, "data", "auth");
  record("S22", "visitor /about: data and auth requests", about, byKey(tracker.calls, "data", "auth"));

  const mark = tracker.mark();
  await open(page, tracker, `/memory/${TOKENS.aPending}`);
  await page.locator('input[inputmode="numeric"]').waitFor();
  const pinCalls = tracker.since(mark);
  record("S22", "visitor PIN screen: data and auth requests", count(pinCalls, "data", "auth"), byKey(pinCalls, "data", "auth"));
  if (reached(6)) {
    expect(about).toBe(1);
    expect(count(pinCalls, "data", "auth")).toBe(4);
  }
});

test("S23 the memory page", { tag: "@cp6" }, async ({ page }) => {
  const tracker = new Tracker(page);
  await open(page, tracker, `/memory/${TOKENS.aPending}`);
  const pin = page.locator('input[inputmode="numeric"]');
  await pin.waitFor();
  const before = catalogueReads(tracker.calls);
  record("S23", "PIN screen: catalogue requests", before, byKey(tracker.calls, "data", "auth"));
  if (reached(6)) expect(before).toBe(0);

  const mark = tracker.mark();
  await pin.fill(PIN);
  await page.click('form:has(input[inputmode="numeric"]) button[type="submit"]');
  await expect(page.getByText("A test memory")).toBeVisible();
  await tracker.settle(page);
  const after = tracker.since(mark);
  record("S23", "after the PIN: data requests", count(after, "data"), byKey(after, "data"));
  record("S23", "after the PIN: whole-catalogue reads", wholeCatalogueReads(after));
  expect(await bodyText(page), "the piece name shows after unlock").toContain(product(1).ar);
  if (reached(6)) {
    expect(wholeCatalogueReads(after)).toBe(0);
    expect(productReads(after)).toBe(1);
  }
});

test("S23 the buyer opens their memory without a PIN", { tag: "@cp6" }, async ({ page, context }) => {
  await signInCookie(context, USERS.a);
  const tracker = new Tracker(page);
  await open(page, tracker, `/memory/${TOKENS.aPending}`);
  await expect(page.getByText("A test memory")).toBeVisible();
  await tracker.settle(page);
  record("S23", "buyer opens the memory: whole-catalogue reads", wholeCatalogueReads(tracker.calls), byKey(tracker.calls, "data"));
  expect(await bodyText(page), "the piece name shows").toContain(product(1).ar);
  if (reached(6)) {
    expect(wholeCatalogueReads(tracker.calls)).toBe(0);
    expect(productReads(tracker.calls)).toBe(1);
  }
});

test("S26 what shows before the catalogue arrives", async ({ page, request }) => {
  for (const [path, key] of [["/products", "no_results"], ["/collections", "no_collections"]] as const) {
    const html = await (await request.get(path)).text();
    const present = html.includes(ar(key));
    record("S26", `server HTML of ${path} says "${ar(key)}"`, present);
    if (reached(2)) {
      expect(present, path).toBe(false);
      expect(html, `${path} ships skeletons`).toContain("data-skeleton");
    }
  }

  // Slow the products read by half a second and watch what the page says meanwhile.
  await page.route("**/rest/v1/products*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.continue();
  });
  await page.goto("/products", { waitUntil: "commit" });
  const begin = Date.now();
  let first: number | null = null;
  let last: number | null = null;
  while (Date.now() - begin < 3000) {
    const seen = await page
      .evaluate((text) => (document.body?.innerText ?? "").includes(text), ar("no_results"))
      .catch(() => false);
    if (seen) {
      first ??= Date.now() - begin;
      last = Date.now() - begin;
    }
    await page.waitForTimeout(40);
  }
  record("S26", `/products with a slow catalogue: "${ar("no_results")}" on screen`, first === null ? "never" : `from ${first} ms to ${last} ms`);
  if (reached(2)) expect(first).toBeNull();
  expect(await bodyText(page), "the products do arrive").toContain(product(1).ar);
});

test("S26 a skeleton stays invisible for 0.2 s, then fades in", async ({ page }) => {
  test.skip(!reached(2), "skeletons arrive with CP2");
  await page.goto("/about", { waitUntil: "load" });
  const seen = await page.evaluate(async () => {
    const add = () => {
      const el = document.createElement("div");
      el.className = "sk-delayed";
      el.textContent = "x";
      document.body.append(el);
      return el;
    };
    const watch = (el: HTMLElement, ms: number) =>
      new Promise<number>((resolve) => {
        let max = 0;
        const begin = performance.now();
        const frame = () => {
          max = Math.max(max, Number(getComputedStyle(el).opacity));
          if (performance.now() - begin < ms) requestAnimationFrame(frame);
          else resolve(max);
        };
        requestAnimationFrame(frame);
      });
    // Data that lands within 0.15 s: the skeleton is removed before it ever shows.
    const quick = add();
    const quickMax = await watch(quick, 150);
    quick.remove();
    // Data that is late: fully visible once 0.2 s + 0.16 s have passed.
    const slow = add();
    const slowAt150 = await watch(slow, 150);
    await new Promise((resolve) => setTimeout(resolve, 300));
    const slowLater = Number(getComputedStyle(slow).opacity);
    slow.remove();
    return { quickMax, slowAt150, slowLater };
  });
  expect(seen.quickMax).toBe(0);
  expect(seen.slowAt150).toBe(0);
  expect(seen.slowLater).toBe(1);
});

test("S26 the sweep follows the reading direction and stops for reduced motion", async ({ browser }) => {
  test.skip(!reached(2), "skeletons arrive with CP2");
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    const context = await browser.newContext({ reducedMotion, locale: "ar-AE", baseURL: BASE_URL, storageState: SPLASH_OFF });
    const page = await context.newPage();
    await page.goto("/about", { waitUntil: "load" });
    const names = await page.evaluate(() => {
      const el = document.createElement("div");
      el.className = "sk";
      document.body.append(el);
      const name = () => getComputedStyle(el, "::after").animationName;
      const rtl = name();
      document.documentElement.dir = "ltr";
      const ltr = name();
      el.remove();
      return { rtl, ltr };
    });
    if (reducedMotion === "reduce") {
      expect(names).toEqual({ rtl: "none", ltr: "none" });
    } else {
      expect(names).toEqual({ rtl: "sk-sweep-rtl", ltr: "sk-sweep-ltr" });
    }
    await context.close();
  }
});

test("S26 a slow catalogue shows the skeleton, which goes when the products arrive", async ({ page }) => {
  test.skip(!reached(2), "skeletons arrive with CP2");
  await page.route("**/rest/v1/products*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
  await page.goto("/products", { waitUntil: "commit" });
  const skeleton = page.locator("[data-skeleton]").first();
  await expect(skeleton).toHaveCSS("opacity", "1");
  await expect(page.getByText(product(1).ar).first()).toBeVisible();
  await expect(page.locator("[data-skeleton]")).toHaveCount(0);
});

test("S26 no skeleton when the catalogue is already loaded", async ({ page }) => {
  test.skip(!reached(2), "skeletons arrive with CP2");
  const tracker = new Tracker(page);
  await open(page, tracker, "/");
  await page.evaluate(() => {
    const flags = window as unknown as { skeletonSeen?: boolean };
    flags.skeletonSeen = false;
    new MutationObserver(() => {
      if (document.querySelector("[data-skeleton]")) flags.skeletonSeen = true;
    }).observe(document.body, { childList: true, subtree: true });
  });
  await page.locator('a[href="/products"]:visible').first().click();
  await expect(page.getByText(product(1).ar).first()).toBeVisible();
  await page.waitForURL("**/products");
  expect(await page.evaluate(() => (window as unknown as { skeletonSeen?: boolean }).skeletonSeen)).toBe(false);
});

test("a file that arrives late does not make React throw the page away and draw it again", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 200)));
  let late = 0;
  let held = 0;
  // The first page render waits for the file of app/error.tsx.
  await page.route("**/_next/static/chunks/app/error-*.js", async (route) => {
    held++;
    await new Promise((resolve) => setTimeout(resolve, late));
    await route.continue();
  });
  await page.addInitScript(() => {
    // React's scheduler uses this when it exists. Each turn takes 60 ms, as on a busy phone.
    Object.assign(window, { setImmediate: (turn: () => void) => setTimeout(turn, 60) });
    const watch = setInterval(() => {
      const main = document.querySelector("main");
      if (!main) return;
      Object.assign(window, { firstMain: main });
      clearInterval(watch);
    }, 5);
  });
  // Several moments, because only those inside a turn put the page at risk.
  const moments = [1500, 1525, 1550, 1575, 1600];
  for (late of moments) {
    await page.goto("/about", { waitUntil: "load" });
    await page.waitForTimeout(800);
    const kept = await page.evaluate(() => (window as unknown as { firstMain: Element }).firstMain.isConnected);
    expect.soft(kept, `the file came ${late} ms late`).toBe(true);
  }
  expect(held).toBe(moments.length);
  expect(errors).toEqual([]);
});
