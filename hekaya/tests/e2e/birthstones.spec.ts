import path from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { birthstoneMonths } from "../../src/lib/i18n";
import { ar, open, signInCookie, Tracker } from "./support/app";
import { api } from "./support/db";
import { SUPABASE_URL } from "./support/env";
import { SHIPPING, STORE, USERS, reset } from "./support/seed";

// The birth months: the scene on the home page, the gallery on /collections, and their controls in the admin.

test.beforeAll(async () => {
  await reset();
});

const ROW = 'section[aria-labelledby="home-collections-title"]';
const SCENE = 'section[aria-labelledby="birthstone-heading"]';
const CARDS = 'button[id^="birthstone-"]';

const slug = (month: number) => `birthstone-${String(month).padStart(2, "0")}`;
const name = (month: number) => birthstoneMonths[month - 1].name.ar;
/** The stone of a month on the home page. */
const stone = (scene: Locator, month: number) => scene.locator(`[data-month="${month - 1}"]`);
/** Slugs of every month except these. */
const allBut = (...shown: number[]) =>
  birthstoneMonths.map((_, i) => i + 1).filter((month) => !shown.includes(month)).map(slug);

/** Answers the browser's reads. The page's HTML still comes from the server, which reads the database. */
async function answer(page: Page, tables: Record<string, unknown[]>): Promise<void> {
  for (const [table, json] of Object.entries(tables)) {
    await page.route(`${SUPABASE_URL}/rest/v1/${table}?*`, (route) =>
      route.request().method() === "GET"
        ? route.fulfill({ json, headers: { "access-control-allow-origin": "*" } })
        : route.continue(),
    );
  }
}

const monthSettings = (saved: object) => ({ admin_settings: [{ data: { birthstones: saved } }] });

const collectionRow = (extra: object) => ({
  id: "one-collection",
  slug: "one-collection",
  name: { ar: "هدايا", en: "Gifts" },
  description: { ar: "هدية", en: "A gift" },
  tone: "#ad627b",
  image: null,
  is_active: true,
  sort_order: 2,
  created_at: "2026-01-01T00:00:00Z",
  ...extra,
});

const pieceRow = (collection: string) => ({
  id: "one-piece",
  slug: "one-piece",
  name: { ar: "قلادة", en: "Necklace" },
  price: 100,
  category_id: "cat-necklaces",
  collection_id: collection,
  images: [],
  is_active: true,
  created_at: "2026-01-01T00:00:00Z",
});

/** Opens the home page and waits until its scene stands still on the first month. */
async function openScene(page: Page): Promise<Locator> {
  await open(page, new Tracker(page), "/");
  const scene = page.locator(SCENE);
  await scene.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect(scene.locator('[aria-pressed="true"]')).toBeVisible();
  await expect(scene.locator('[data-ready="true"]')).toHaveCount(1);
  return scene;
}

async function expectMonth(scene: Locator, month: number): Promise<void> {
  await expect(stone(scene, month)).toHaveAttribute("aria-pressed", "true");
  await expect(scene.locator('[aria-pressed="true"]')).toHaveCount(1);
  await expect(scene.locator("h2")).toContainText(name(month));
}

test("the home scene opens on January, follows the Arabic order and links to the chosen month", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const scene = await openScene(page);
  await expect(scene.locator("[data-month]")).toHaveCount(12);
  await expect(scene.locator("button[data-month]:visible")).toHaveCount(9);
  await expect(scene.locator("[data-running]")).toHaveCount(0);
  await expectMonth(scene, 1);

  await stone(scene, 1).focus();
  for (const [key, month] of [["ArrowRight", 12], ["ArrowLeft", 1], ["ArrowLeft", 2]] as const) {
    await page.keyboard.press(key);
    await expectMonth(scene, month);
    await expect(stone(scene, month)).toBeFocused();
  }
  // With Alt, Ctrl or Cmd the arrows belong to the browser.
  await page.keyboard.press("Control+ArrowLeft");
  await expectMonth(scene, 2);

  await scene.locator("h2 a").click();
  await expect(page).toHaveURL(new RegExp(`/products\\?collection=${slug(2)}$`));
});

test("the home collections show the visible months in one row, which the arrows move", async ({ page }) => {
  await answer(page, monthSettings({ hidden: [slug(4)], stories: {} }));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, new Tracker(page), "/");
  const section = page.locator(ROW);
  await section.scrollIntoViewIfNeeded();
  const cards = section.locator("a[href*='collection=']");
  await expect(cards).toHaveCount(11);
  await expect(cards.first()).toContainText(name(1));
  await expect(cards.nth(3)).toContainText(name(5));

  const back = section.getByRole("button", { name: ar("previous") });
  const on = section.getByRole("button", { name: ar("next") });
  await expect(back).toHaveAttribute("aria-disabled", "true");
  await expect(cards.last()).not.toBeInViewport();
  await expect(async () => {
    await on.click();
    await expect(on).toHaveAttribute("aria-disabled", "true", { timeout: 300 });
  }).toPass();
  await expect(cards.last()).toBeInViewport();
  await expect(back).toHaveAttribute("aria-disabled", "false");
});

test("the admin's own collections come before the months in the home row", async ({ page }) => {
  await answer(page, { collections: [collectionRow({})], products: [pieceRow("one-collection")] });
  await open(page, new Tracker(page), "/");
  const cards = page.locator(ROW).locator("a[href*='collection=']");
  await expect(cards).toHaveCount(13);
  await expect(cards.first()).toContainText("هدايا");
  await expect(cards.nth(1)).toContainText(name(1));
  await page.locator(ROW).scrollIntoViewIfNeeded();
  await expect(cards.first()).toBeInViewport();
});

test("a month's link opens the shop on its own pieces", async ({ page }) => {
  const other = { ...pieceRow("one-collection"), id: "two", slug: "two", name: { ar: "سوار", en: "Bracelet" } };
  await answer(page, { collections: [collectionRow({}), collectionRow({ id: "one-month", slug: slug(10) })], products: [pieceRow("one-month"), other] });
  await open(page, new Tracker(page), `/products?collection=${slug(10)}`);
  await expect(page.locator("main a[href='/product/one-piece']")).toBeVisible();
  await expect(page.locator("main a[href='/product/two']")).toHaveCount(0);
});

test("months chosen quickly blend into each other without a cut", async ({ page }) => {
  const scene = await openScene(page);
  await scene.evaluate((section) => {
    const seen = window as unknown as { jump: number };
    seen.jump = 0;
    let before: Map<string, number> | undefined;
    let last = 0;
    const tick = () => {
      // How much of the backdrop each photo holds, from the top layer down.
      const share = new Map<string, number>();
      let left = 1;
      for (const layer of [...section.querySelectorAll("[data-ready]")].reverse()) {
        const photo = layer.querySelector("img")!;
        const shown = photo.naturalWidth ? Number(getComputedStyle(layer).opacity) : 0;
        share.set(photo.src, (share.get(photo.src) ?? 0) + left * shown);
        left *= 1 - shown;
      }
      const now = performance.now();
      // Frames skipped by a busy machine say nothing about a cut.
      if (before && now - last < 60) {
        for (const src of new Set([...share.keys(), ...before.keys()])) {
          seen.jump = Math.max(seen.jump, Math.abs((share.get(src) ?? 0) - (before.get(src) ?? 0)));
        }
      }
      before = share;
      last = now;
      requestAnimationFrame(tick);
    };
    tick();
  });

  for (const month of [2, 3, 2, 3, 4]) {
    await stone(scene, month).dispatchEvent("click");
    await page.waitForTimeout(500);
  }
  await expectMonth(scene, 4);
  await expect(scene.locator("[data-ready]"), "the photos underneath are dropped").toHaveCount(1);
  expect(await page.evaluate(() => (window as unknown as { jump: number }).jump)).toBeLessThan(0.4);
});

test("with two months left, the arrows go round them both ways", async ({ page }) => {
  await answer(page, monthSettings({ hidden: allBut(1, 7) }));
  const scene = await openScene(page);
  await expect(scene.locator("[data-month]")).toHaveCount(2);
  await stone(scene, 1).focus();
  for (const [key, month] of [["ArrowLeft", 7], ["ArrowLeft", 1], ["ArrowRight", 7], ["ArrowRight", 1]] as const) {
    await page.keyboard.press(key);
    await expectMonth(scene, month);
    // The stones take about a second to travel; the chosen one keeps the focus all the way.
    await page.waitForTimeout(1100);
    await expect(stone(scene, month)).toBeFocused();
    await expect(stone(scene, month)).toBeInViewport();
  }
});

test("if the motion file cannot load, the months stand in a row and still work", async ({ page }) => {
  // Its name changes with every build, so it is known by what it holds.
  await page.route("**/_next/static/chunks/*.js", async (route) => {
    const response = await route.fetch();
    const isMotion = (await response.text()).includes("data-running");
    await (isMotion ? route.abort() : route.fulfill({ response }));
  });
  await page.goto("/");
  const scene = page.locator(SCENE);
  await scene.scrollIntoViewIfNeeded();
  await expect(scene.locator('[data-still="true"]')).toBeVisible();
  await expect(scene.locator("button[data-month]:visible")).toHaveCount(12);
  await stone(scene, 5).click();
  await expectMonth(scene, 5);
});

test("the cards show one image each and the preview wraps in both directions", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, new Tracker(page), "/collections");
  const cards = page.locator(CARDS);
  await expect(cards).toHaveCount(12);
  for (const card of await cards.all()) await expect(card.locator("img")).toHaveCount(1);
  const last = cards.last();
  await last.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: ar("birthstone_next") }).click();
  await expect(dialog.getByRole("heading")).toHaveText(name(1));
  await page.keyboard.press("ArrowRight");
  await expect(dialog.getByRole("heading")).toHaveText(name(12));
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(last).toBeFocused();
});

test("a month shows its collection's name and photo, and every month links to its pieces", async ({ page }) => {
  const month = collectionRow({ id: "one-month", slug: slug(10), name: { ar: "وردي", en: "Rose" }, image: "/hero/firsts-desktop.webp" });
  await answer(page, { collections: [month] });
  await open(page, new Tracker(page), "/collections");
  const card = page.locator("#" + slug(10));
  await expect(card).toContainText("وردي");
  await expect(card.locator("img")).toHaveAttribute("src", /firsts-desktop/);
  await card.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("link")).toHaveAttribute("href", `/products?collection=${slug(10)}`);
  await dialog.getByRole("button", { name: ar("birthstone_next") }).click();
  await expect(dialog.getByRole("heading")).toHaveText(name(11));
  await expect(dialog.getByRole("link")).toHaveAttribute("href", `/products?collection=${slug(11)}`);

  // The scene is drawn for the designer's photos, so its backdrop is always the stone's own.
  const scene = await openScene(page);
  await stone(scene, 10).dispatchEvent("click");
  await expect(scene.locator("h2")).toContainText("وردي");
  await expect(scene.locator("[data-ready] img").last()).toHaveAttribute("src", /cover-10/);
});

test("a hidden month is left out of the scene, the gallery and the preview", async ({ page }) => {
  const story = "جملة كتبها صاحب المتجر";
  await answer(page, monthSettings({ hidden: [slug(1), slug(4)], stories: { [slug(2)]: { ar: story, en: "" } } }));
  const scene = await openScene(page);
  await expect(scene.locator("[data-month]")).toHaveCount(10);
  await expectMonth(scene, 2);
  await expect(scene.getByText(story)).toBeVisible();
  await stone(scene, 2).focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expectMonth(scene, 5);

  await open(page, new Tracker(page), "/collections");
  await expect(page.locator(CARDS)).toHaveCount(10);
  await page.locator("#" + slug(3)).click();
  await page.getByRole("dialog").getByRole("button", { name: ar("birthstone_next") }).click();
  await expect(page.getByRole("dialog").getByRole("heading")).toHaveText(name(5));
});

test("with every month hidden, the pages keep their heading and the other collections", async ({ page }) => {
  await answer(page, { ...monthSettings({ hidden: allBut() }), collections: [collectionRow({})] });
  await open(page, new Tracker(page), "/collections");
  await expect(page.locator(CARDS)).toHaveCount(0);
  await expect(page.locator("h1")).toHaveText(ar("collections_page_title"));
  await expect(page.locator("main").getByText("هدايا", { exact: true })).toBeVisible();
  await open(page, new Tracker(page), "/");
  await expect(page.locator(SCENE)).toHaveCount(0);
  await expect(page.locator("h1")).toHaveCount(1);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("a swipe that starts on a stone brings the next month", async ({ page, context }) => {
    const scene = await openScene(page);
    const finger = await context.newCDPSession(page);
    const box = (await stone(scene, 1).boundingBox())!;
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", moved?: number) =>
      finger.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: moved === undefined ? [] : [{ x: box.x + box.width / 2 + moved, y: box.y + box.height / 2 }],
      });
    await touch("touchStart", 0);
    for (let moved = 11; moved <= 77; moved += 11) await touch("touchMove", moved);
    // Resting before lifting: a flick would carry on to later months.
    await page.waitForTimeout(150);
    await touch("touchEnd");
    // Right to left: a swipe towards the right brings the next month.
    await expectMonth(scene, 2);
    await expect(page).toHaveURL(/\/$/);
  });
});

test.describe("in the admin", () => {
  test.beforeEach(async () => {
    await reset();
  });

  const savedSettings = async () =>
    (await api<{ data: Record<string, unknown> }[]>("GET", "/rest/v1/admin_settings?id=eq.1&select=data"))[0].data;
  const savedMonth = async (month: number) =>
    (await api<Record<string, unknown>[]>("GET", `/rest/v1/collections?slug=eq.${slug(month)}&select=*`))[0];
  const button = (page: Page, action: "birthstone_hide" | "birthstone_show" | "birthstone_edit", month: number) =>
    page.getByRole("button", { name: `${ar(action)} ${birthstoneMonths[month - 1].month.ar}`, exact: true });

  async function openMonths(page: Page): Promise<void> {
    await signInCookie(page.context(), USERS.admin);
    await open(page, new Tracker(page), "/admin/collections");
    await page.getByRole("button", { name: ar("birthstone_admin_tab") }).click();
    await expect(button(page, "birthstone_edit", 12)).toBeVisible();
  }

  test("the eye hides a month from customers and brings it back, and touches no other setting", async ({ page, browser }) => {
    await openMonths(page);
    await button(page, "birthstone_hide", 3).click();
    await expect(button(page, "birthstone_show", 3)).toBeEnabled();
    expect(await savedSettings()).toEqual({ store: STORE, shipping: SHIPPING, birthstones: { hidden: [slug(3)], stories: {} } });

    const customer = await browser.newPage();
    await open(customer, new Tracker(customer), "/collections");
    await expect(customer.locator(CARDS)).toHaveCount(11);
    await expect(customer.locator("#" + slug(3))).toHaveCount(0);

    await button(page, "birthstone_show", 3).click();
    await expect(button(page, "birthstone_hide", 3)).toBeEnabled();
    expect(await savedSettings()).toEqual({ store: STORE, shipping: SHIPPING, birthstones: { hidden: [], stories: {} } });
    await open(customer, new Tracker(customer), "/collections");
    await expect(customer.locator(CARDS)).toHaveCount(12);
    await customer.close();
  });

  test("the next page the server builds follows the eye at once", async ({ page }) => {
    const html = async () => (await page.request.get("/collections")).text();
    const card = `id="${slug(7)}"`;
    const press = async (action: "birthstone_hide" | "birthstone_show") => {
      const dropped = page.waitForResponse((response) => response.url().endsWith("/api/admin/months"));
      await button(page, action, 7).click();
      expect((await dropped).status()).toBe(200);
    };
    await openMonths(page);
    expect(await html()).toContain(card);
    await press("birthstone_hide");
    expect(await html()).not.toContain(card);
    await press("birthstone_show");
    expect(await html()).toContain(card);
  });

  test("a photo that finishes uploading after its form closed is dropped, not put in the next form", async ({ page }) => {
    await openMonths(page);
    let finish = () => {};
    const held = new Promise<void>((resolve) => (finish = resolve));
    await page.route(`${SUPABASE_URL}/storage/v1/object/product-images/**`, async (route) => {
      await held;
      await route.fallback();
    });
    const sent = (method: string) => page.waitForRequest((request) => request.method() === method && request.url().includes("/storage/v1/object/product-images"));

    await button(page, "birthstone_edit", 1).click();
    const uploading = sent("POST");
    await page.locator('input[type="file"]').setInputFiles(path.resolve(__dirname, "../../public/child.png"));
    await uploading;
    await page.getByRole("button", { name: ar("back"), exact: true }).click();
    await button(page, "birthstone_edit", 2).click();
    await expect(page.getByRole("heading", { name: `${ar("birthstone_edit")} ${birthstoneMonths[1].month.ar}` })).toBeVisible();

    const removed = sent("DELETE");
    finish();
    await removed;
    await expect(page.getByText("ارفع صورة")).toBeVisible();
    await page.getByRole("button", { name: "حفظ", exact: true }).click();
    await expect(page.getByText("تم الحفظ")).toBeVisible();
    expect(await savedMonth(2)).toMatchObject({ image: null });
  });

  test("a month's name and both its sentences are the owner's to write", async ({ page, browser }) => {
    await openMonths(page);
    await button(page, "birthstone_edit", 1).click();
    const box = (label: string) => page.getByText(label, { exact: true }).locator("..").locator("input, textarea");
    await box("الاسم (عربي)").fill("عقيق يناير");
    await box(`${ar("birthstone_card_line")} (عربي)`).fill("جملة البطاقة الجديدة");
    await box(`${ar("birthstone_home_line")} (عربي)`).fill("جملة الرئيسية الجديدة");
    await page.getByRole("button", { name: "حفظ", exact: true }).click();
    await expect(page.getByText("تم الحفظ")).toBeVisible();

    expect(await savedMonth(1)).toMatchObject({ is_active: true, name: { ar: "عقيق يناير" }, description: { ar: "جملة البطاقة الجديدة" } });
    expect(await savedSettings()).toEqual({
      store: STORE,
      shipping: SHIPPING,
      birthstones: { hidden: [], stories: { [slug(1)]: { ar: "جملة الرئيسية الجديدة", en: birthstoneMonths[0].story.en } } },
    });

    const customer = await browser.newPage();
    await open(customer, new Tracker(customer), "/collections");
    await expect(customer.locator("#" + slug(1))).toContainText("عقيق يناير");
    await expect(customer.locator("#" + slug(1))).toContainText("جملة البطاقة الجديدة");
    const scene = await openScene(customer);
    await expect(scene.locator("h2")).toContainText("عقيق يناير");
    await expect(scene.getByText("جملة الرئيسية الجديدة")).toBeVisible();
    await customer.close();
  });

  test("saving a month's card keeps what another device changed while the form was open", async ({ page }) => {
    await openMonths(page);
    await button(page, "birthstone_edit", 3).click();
    const birthstones = { hidden: [slug(3)], stories: { [slug(3)]: { ar: "من جهاز آخر", en: "From another device" } } };
    await api("PATCH", "/rest/v1/admin_settings?id=eq.1", { data: { store: STORE, shipping: SHIPPING, birthstones } });
    // The admin comes back to this tab, which reads the settings again.
    const reread = page.waitForResponse((response) => response.url().includes("/rest/v1/admin_settings"));
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await reread;

    const card = page.getByText(`${ar("birthstone_card_line")} (عربي)`, { exact: true }).locator("..").locator("textarea");
    await card.fill("بطاقة جديدة");
    await page.getByRole("button", { name: "حفظ", exact: true }).click();
    await expect(page.getByText("تم الحفظ")).toBeVisible();
    expect(await savedMonth(3)).toMatchObject({ description: { ar: "بطاقة جديدة" } });
    expect(await savedSettings()).toEqual({ store: STORE, shipping: SHIPPING, birthstones });
  });

  test("after a save that failed halfway, the next one still saves what the form shows", async ({ page }) => {
    await openMonths(page);
    await button(page, "birthstone_edit", 3).click();
    let refuse = true;
    await page.route(`${SUPABASE_URL}/rest/v1/collections*`, (route) =>
      refuse && route.request().method() === "POST" ? route.fulfill({ status: 500, json: { message: "refused" } }) : route.fallback(),
    );
    const visible = page.locator("label").filter({ hasText: ar("birthstone_visible") }).locator('input[type="checkbox"]');
    const save = page.getByRole("button", { name: "حفظ", exact: true });
    await visible.uncheck();
    await save.click();
    await expect(page.getByText("تعذّر الحفظ")).toBeVisible();

    refuse = false;
    await visible.check();
    await save.click();
    await expect(page.getByText("تم الحفظ")).toBeVisible();
    expect(await savedSettings()).toMatchObject({ birthstones: { hidden: [] } });
  });
});
