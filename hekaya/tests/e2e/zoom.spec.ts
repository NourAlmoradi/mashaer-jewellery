import path from "node:path";
import sharp from "sharp";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { ar, open, signInCookie, Tracker } from "./support/app";
import { removeFiles, sql } from "./support/db";
import { BASE_URL, reached } from "./support/env";
import { record } from "./support/record";
import { USERS, product, reset } from "./support/seed";
import { SPLASH_OFF } from "./support/splash";

// S28: zooming product photos (CP10).

test.beforeAll(async () => {
  await reset();
});

const STAGE = "[data-zoom-stage]";
const LAYER = "[data-zoom-layer]";
const VIEWER = "[data-image-viewer]";

/** The zoom scale of an element's transform (1 when it has none). */
const scaleOf = (locator: Locator) =>
  locator.evaluate((el) => {
    const m = getComputedStyle(el).transform;
    if (!m || m === "none") return 1;
    const [a, b] = m.match(/matrix\(([^)]+)\)/)![1].split(",").map(Number);
    return Math.round(Math.hypot(a, b) * 100) / 100;
  });
const viewerImage = (page: Page) => page.locator(`${VIEWER} img`).first();
const counter = (page: Page) => page.locator(`${VIEWER} [aria-live]`).innerText();

async function openProduct(page: Page) {
  const tracker = new Tracker(page);
  await open(page, tracker, `/product/${product(1).slug}`);
  await page.locator(STAGE).waitFor();
}

test("S28 desktop: hovering zooms 2.5x inside the photo, following the pointer, with a sharper copy", { tag: "@cp10" }, async ({ page }) => {
  const sharpRequests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/_next/image") && r.url().includes("w=2048")) sharpRequests.push(r.url());
  });
  await openProduct(page);
  const stage = page.locator(STAGE);
  const box = (await stage.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.2);
  await expect.poll(() => scaleOf(page.locator(LAYER))).toBe(2.5);
  const originTopLeft = await page.locator(LAYER).evaluate((el) => getComputedStyle(el).transformOrigin);
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.8, { steps: 5 });
  await page.waitForTimeout(600);
  const originBottomRight = await page.locator(LAYER).evaluate((el) => getComputedStyle(el).transformOrigin);
  await page.mouse.move(box.x - 40, box.y - 40);
  await expect.poll(() => scaleOf(page.locator(LAYER))).toBe(1);
  record("S28", "desktop hover: zoom / origin moved with the pointer / sharper copy requested", `2.5 / ${originTopLeft !== originBottomRight} / ${sharpRequests.length > 0}`);
  expect(originTopLeft).not.toBe(originBottomRight);
  expect(sharpRequests.length).toBeGreaterThan(0);
  expect(sharpRequests[0]).toContain("q=95");
});

test("S28 desktop: a click opens the viewer; Esc closes it and returns focus", { tag: "@cp10" }, async ({ page }) => {
  await openProduct(page);
  await page.locator(STAGE).click();
  const viewer = page.locator(VIEWER);
  await expect(viewer).toBeVisible();
  await expect(viewer).toHaveAttribute("role", "dialog");
  const focusedClose = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
  const locked = await page.evaluate(() => document.documentElement.style.overflow);
  const firstCount = await counter(page);
  await page.keyboard.press("Escape");
  await expect(viewer).toHaveCount(0);
  const focusBack = await page.evaluate(() => document.activeElement?.hasAttribute("data-zoom-stage") ?? false);
  const unlocked = await page.evaluate(() => document.documentElement.style.overflow);
  record("S28", "viewer: focus on Close / page scroll locked / counter / focus back on the photo after Esc", `${focusedClose} / ${locked} / ${firstCount} / ${focusBack}`);
  expect(focusedClose).toBe(ar("viewer_close"));
  expect(locked).toBe("hidden");
  expect(firstCount).toBe("1 / 4");
  expect(focusBack).toBe(true);
  expect(unlocked).toBe("");
});

test("S28 viewer: arrow keys, buttons and the thumbnail strip change the photo, and the page follows", { tag: "@cp10" }, async ({ page }) => {
  await openProduct(page);
  await page.locator(STAGE).click();
  await expect(page.locator(VIEWER)).toBeVisible();
  // Right to left: ArrowLeft moves forward.
  await page.keyboard.press("ArrowLeft");
  const afterLeft = await counter(page);
  await page.keyboard.press("ArrowRight");
  const afterRight = await counter(page);
  await page.getByRole("button", { name: ar("viewer_next") }).click();
  const afterNext = await counter(page);
  await page.locator(VIEWER).getByRole("button", { name: `${ar("viewer_photo")} 3` }).click();
  const afterThumb = await counter(page);
  await page.keyboard.press("Escape");
  await expect(page.locator(VIEWER)).toHaveCount(0);
  const pageThumb = await page.locator(`button[aria-current="true"][aria-label$=" 3"]`).count();
  record("S28", "viewer: after ArrowLeft / ArrowRight / Next / thumbnail 3 / page shows photo 3", `${afterLeft} / ${afterRight} / ${afterNext} / ${afterThumb} / ${pageThumb === 1}`);
  expect([afterLeft, afterRight, afterNext, afterThumb]).toEqual(["2 / 4", "1 / 4", "2 / 4", "3 / 4"]);
  expect(pageThumb).toBe(1);
});

test("S28 viewer: the wheel zooms up to 4x, a double click zooms to 2.5x and back", { tag: "@cp10" }, async ({ page }) => {
  await openProduct(page);
  await page.locator(STAGE).click();
  const img = viewerImage(page);
  await expect(page.locator(VIEWER)).toBeVisible();
  await page.waitForTimeout(600);
  const box = (await img.boundingBox())!;
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -400);
  const wheelMax = await scaleOf(img);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 400);
  const wheelBack = await scaleOf(img);
  await page.mouse.click(cx, cy);
  await page.mouse.click(cx, cy);
  await expect.poll(() => scaleOf(img)).toBe(2.5);
  await page.waitForTimeout(400);
  await page.mouse.click(cx, cy);
  await page.mouse.click(cx, cy);
  await expect.poll(() => scaleOf(img)).toBe(1);
  record("S28", "viewer: wheel zoom max / after wheeling back / double click in and out", `${wheelMax} / ${wheelBack} / 2.5 → 1`);
  expect(wheelMax).toBe(4);
  expect(wheelBack).toBe(1);
});

/** Drags inside the viewer with the mouse, like a one-finger swipe. */
async function swipe(page: Page, dx: number, dy: number) {
  const box = (await viewerImage(page).boundingBox())!;
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 8 });
  await page.mouse.up();
}

test("S28 viewer: swiping sideways changes the photo, swiping down closes", { tag: "@cp10" }, async ({ page }) => {
  await openProduct(page);
  await page.locator(STAGE).click();
  await expect(page.locator(VIEWER)).toBeVisible();
  await page.waitForTimeout(600);
  await swipe(page, 160, 0);
  const afterRightSwipe = await counter(page);
  await swipe(page, -160, 0);
  const afterLeftSwipe = await counter(page);
  await swipe(page, 0, 200);
  await expect(page.locator(VIEWER)).toHaveCount(0);
  record("S28", "viewer: after a swipe right / a swipe left / swipe down closes", `${afterRightSwipe} / ${afterLeftSwipe} / true`);
  // Right to left: a swipe towards the right brings the next photo.
  expect(afterRightSwipe).toBe("2 / 4");
  expect(afterLeftSwipe).toBe("1 / 4");
});

test("S28 viewer: a two-finger pinch zooms, capped at 4x", { tag: "@cp10" }, async ({ page }) => {
  await openProduct(page);
  await page.locator(STAGE).click();
  await expect(page.locator(VIEWER)).toBeVisible();
  await page.waitForTimeout(600);
  const pinch = (spread: number) =>
    page.evaluate((to) => {
      const root = document.querySelector("[data-image-viewer]") as HTMLElement;
      const r = root.querySelector("img")!.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const fire = (type: string, id: number, px: number) =>
        root.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: "touch", clientX: px, clientY: y, bubbles: true, isPrimary: id === 1 }));
      fire("pointerdown", 1, x - 40);
      fire("pointerdown", 2, x + 40);
      fire("pointermove", 1, x - to);
      fire("pointermove", 2, x + to);
      fire("pointerup", 1, x - to);
      fire("pointerup", 2, x + to);
    }, spread);
  await pinch(80);
  const doubled = await scaleOf(viewerImage(page));
  await pinch(400);
  const capped = await scaleOf(viewerImage(page));
  record("S28", "viewer: pinch from 80 to 160 px apart / a very wide pinch", `${doubled} / ${capped}`);
  expect(doubled).toBe(2);
  expect(capped).toBe(4);
});

test("S28 reduced motion: the viewer opens without growing from the photo", { tag: "@cp10" }, async ({ browser }) => {
  const context = await browser.newContext({ baseURL: BASE_URL, locale: "ar-AE", reducedMotion: "reduce", storageState: SPLASH_OFF });
  const page = await context.newPage();
  await openProduct(page);
  await page.locator(STAGE).click();
  const transform = await page.locator(`${VIEWER} > div`).first().evaluate((el) => getComputedStyle(el).transform);
  record("S28", "reduced motion: viewer box transform right after opening", transform);
  await context.close();
  expect(transform).toBe("none");
});

test("S28 phone: no hover zoom; a tap opens the viewer, which hides the arrow buttons", { tag: "@cp10" }, async ({ browser }) => {
  const context = await browser.newContext({ baseURL: BASE_URL, locale: "ar-AE", viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, storageState: SPLASH_OFF });
  const page = await context.newPage();
  await openProduct(page);
  const hint = await page.locator(STAGE).innerText();
  await page.locator(STAGE).tap();
  await expect(page.locator(VIEWER)).toBeVisible();
  // Hidden on purpose, so found by its label rather than by role.
  const arrows = await page.locator(`${VIEWER} button[aria-label="${ar("viewer_next")}"]`).evaluate((el) => getComputedStyle(el).display);
  record("S28", "phone: hint / arrow buttons in the viewer", `${hint} / ${arrows}`);
  await context.close();
  expect(hint).toBe(ar("zoom_hint_tap"));
  expect(arrows).toBe("none");
});

test("S28 a product with no photo keeps its drawing and has nothing to zoom", { tag: "@cp10" }, async ({ page }) => {
  const tracker = new Tracker(page);
  await open(page, tracker, `/product/${product(9).slug}`);
  const stages = await page.locator(STAGE).count();
  const drawn = await page.locator("main .aspect-square svg").count();
  record("S28", "product with no photo: zoom stages / drawn placeholders", `${stages} / ${drawn}`);
  expect(stages).toBe(0);
  expect(drawn).toBeGreaterThan(0);
});

test("S28 an old data: photo zooms from itself, with no optimiser request", { tag: "@cp10" }, async ({ page }) => {
  const dataUrl = "data:image/png;base64," + (await sharp({ create: { width: 8, height: 8, channels: 3, background: "#c9a96e" } }).png().toBuffer()).toString("base64");
  sql(`update public.products set images = array['${dataUrl}'] where id = '${product(5).id}'`);
  try {
    const optimiser: string[] = [];
    page.on("request", (r) => r.url().includes("/_next/image") && optimiser.push(r.url()));
    const tracker = new Tracker(page);
    await open(page, tracker, `/product/${product(5).slug}`);
    const stage = page.locator(STAGE);
    const box = (await stage.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await expect.poll(() => page.locator(`${LAYER} img`).count()).toBe(2);
    const sources = await page.locator(`${LAYER} img`).evaluateAll((imgs) => imgs.map((i) => (i as HTMLImageElement).currentSrc.slice(0, 15)));
    const forThisPhoto = optimiser.filter((u) => u.includes("data%3Aimage"));
    record("S28", "data: photo: sources while zoomed / optimiser requests for it", `${sources.join(", ")} / ${forThisPhoto.length}`);
    expect(sources.every((s) => s.startsWith("data:image/png"))).toBe(true);
    expect(forThisPhoto.length).toBe(0);
  } finally {
    await reset();
  }
});

test("S28 the admin upload keeps photos up to 2400 px", { tag: "@cp10" }, async ({ page, context }) => {
  await signInCookie(context, USERS.admin);
  const uploaded: { path: string; width: number; height: number }[] = [];
  await page.route("**/storage/v1/object/product-images/**", async (route) => {
    const request = route.request();
    if (request.method() === "POST") {
      // The storage client sends the photo inside multipart form data: cut the JPEG out by its markers.
      const body = request.postDataBuffer()!;
      const jpeg = body.subarray(body.indexOf(Buffer.from([0xff, 0xd8, 0xff])), body.lastIndexOf(Buffer.from([0xff, 0xd9])) + 2);
      const meta = await sharp(jpeg).metadata();
      uploaded.push({ path: new URL(request.url()).pathname.split("/product-images/")[1], width: meta.width!, height: meta.height! });
    }
    await route.continue();
  });
  const tracker = new Tracker(page);
  await open(page, tracker, "/admin/products");
  await page.getByRole("button", { name: ar("add_product") }).click();
  // A real shop photo, 3344 x 1882, saved as a large JPEG like a phone photo.
  const big = await sharp(path.resolve(__dirname, "../../public/hero/brand-desktop.webp")).jpeg({ quality: 95 }).toBuffer();
  await page.locator('input[type="file"]').setInputFiles({ name: "big.jpg", mimeType: "image/jpeg", buffer: big });
  await expect.poll(() => uploaded.length, { timeout: 20_000 }).toBe(1);
  record("S28", "admin upload of a 3344 x 1882 photo: stored size", `${uploaded[0].width} x ${uploaded[0].height}`);
  await removeFiles("product-images", uploaded.map((u) => u.path));
  if (reached(10)) expect(Math.max(uploaded[0].width, uploaded[0].height)).toBe(2400);
});
