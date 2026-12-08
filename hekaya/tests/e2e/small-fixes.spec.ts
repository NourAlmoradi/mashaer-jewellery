import { expect, test, type APIResponse, type BrowserContext, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { ar, open, signInCookie, Tracker, writeSession } from "./support/app";
import { api, authUserHits, listFiles, removeFiles, sql, tokenRefreshes, uploadFile } from "./support/db";
import { reached, SUPABASE_URL } from "./support/env";
import { record } from "./support/record";
import { FIXTURE_FILES, USERS, reset } from "./support/seed";

// CP1: the About video and the middleware; deleting a collection and its cover.

const BUCKET = "product-images";
const VIDEO = "/media/mashaer-story.mp4";
const VIDEO_SIZE = fs.statSync(path.resolve(__dirname, "../../public/media/mashaer-story.mp4")).size;
const PHOTO_BYTES = fs.readFileSync(path.resolve(__dirname, "../../public/necklaces.png"));

/** Waits for the auth server's log to catch up, then counts what `action` caused. */
async function authDuring(page: Page, action: () => Promise<APIResponse>) {
  const since = new Date(Date.now() - 200);
  const response = await action();
  await page.waitForTimeout(700);
  return { response, userCalls: authUserHits(since), refreshes: tokenRefreshes(since) };
}

const setsAuthCookie = (response: APIResponse): boolean =>
  response
    .headersArray()
    .some((header) => header.name.toLowerCase() === "set-cookie" && /^sb-[^=]*-auth-token/.test(header.value));

/** A signed-in session whose access token the client treats as expired, so the next server check refreshes it. */
async function signInExpired(context: BrowserContext, email: string): Promise<void> {
  const session = await signInCookie(context, email);
  await writeSession(context, { ...session, expires_at: Math.floor(Date.now() / 1000) - 60 });
}

test.describe("CP1a the About video and the middleware", () => {
  test.beforeEach(async () => {
    await reset();
  });

  test("CP1a the About video does not run the session middleware", async ({ page, context }) => {
    await signInCookie(context, USERS.a);
    const tracker = new Tracker(page);
    await open(page, tracker, "/about");
    await page.waitForTimeout(500);

    const { response, userCalls } = await authDuring(page, () =>
      context.request.get(VIDEO, { headers: { Range: "bytes=0-1023" } }),
    );
    expect(response.status()).toBe(206);
    record("CP1", "signed in, one request for the About video: GET /user calls on the auth server", userCalls);
    if (reached(1)) expect(userCalls).toBe(0);
  });

  test("CP1a the whole video is served with the site's security headers", async ({ page, context }) => {
    await signInCookie(context, USERS.a);
    const { response, userCalls } = await authDuring(page, () => context.request.get(VIDEO));
    const headers = response.headers();

    expect(response.status()).toBe(200);
    expect(headers["content-type"]).toBe("video/mp4");
    expect((await response.body()).length).toBe(VIDEO_SIZE);
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["strict-transport-security"]).toContain("max-age=");
    expect(headers["content-security-policy"]).toContain("default-src 'self'");
    record("CP1", "signed in, full video request: GET /user calls on the auth server", userCalls);
    if (reached(1)) expect(userCalls).toBe(0);
  });

  test("CP1a an expired session is refreshed by a page, not by the video", async ({ page, context }) => {
    await signInExpired(context, USERS.a);
    const video = await authDuring(page, () => context.request.get(VIDEO, { headers: { Range: "bytes=0-1023" } }));
    expect(video.response.status()).toBe(206);
    record("CP1", "expired session, video request: sessions refreshed", video.refreshes);
    record("CP1", "expired session, video request: answer sets the auth cookie", setsAuthCookie(video.response));
    if (reached(1)) {
      expect(video.refreshes).toBe(0);
      expect(setsAuthCookie(video.response)).toBe(false);
    }

    await signInExpired(context, USERS.a);
    const about = await authDuring(page, () => context.request.get("/about"));
    expect(about.response.status()).toBe(200);
    record("CP1", "expired session, /about request: sessions refreshed", about.refreshes);
    expect(about.refreshes).toBe(1);
    expect(setsAuthCookie(about.response)).toBe(true);
  });

  test("CP1a pages, and paths that only mention mp4, still run the middleware", { tag: "@cp4" }, async ({ page, context }) => {
    // The middleware's visible work is refreshing an expired session; CP4 stops it calling /user.
    for (const url of ["/about", "/about?file=story.mp4", "/products"]) {
      await signInExpired(context, USERS.a);
      const { response, refreshes } = await authDuring(page, () => context.request.get(url));
      expect(response.status()).toBe(200);
      record("CP1", `expired session, ${url}: sessions refreshed`, refreshes);
      expect(refreshes, url).toBe(1);
      expect(setsAuthCookie(response), url).toBe(true);
    }
  });

  test("CP1a the poster stays outside the middleware and a missing video answers 404", async ({ page, context }) => {
    await signInCookie(context, USERS.a);
    const poster = await authDuring(page, () => context.request.get("/media/mashaer-story-poster.webp"));
    expect(poster.response.status()).toBe(200);
    expect(poster.userCalls).toBe(0);

    const missing = await authDuring(page, () => context.request.get("/media/no-such-film.mp4"));
    record("CP1", "missing .mp4: status", missing.response.status());
    expect(missing.response.status()).toBe(404);
  });

  test("CP1a the About page loads, plays and pauses the video", async ({ page, context }) => {
    await signInCookie(context, USERS.a);
    const tracker = new Tracker(page);
    const statuses: number[] = [];
    page.on("response", (response) => {
      if (new URL(response.url()).pathname === VIDEO) statuses.push(response.status());
    });
    await open(page, tracker, "/about");
    const video = page.locator("video");
    await video.scrollIntoViewIfNeeded();

    // The page starts the film by itself once it is in view.
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 15_000 }).toBeGreaterThan(0.3);
    expect(await video.evaluate((v: HTMLVideoElement) => v.error)).toBeNull();

    await page.getByRole("button", { name: ar("about_film_pause") }).click();
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
    const pausedAt = await video.evaluate((v: HTMLVideoElement) => v.currentTime);
    await page.getByRole("button", { name: ar("about_film_play") }).click();
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(pausedAt + 0.3);

    record("CP1", "/about: video response statuses", statuses.join(","));
    expect(statuses.length).toBeGreaterThan(0);
    expect(statuses.every((status) => status === 200 || status === 206)).toBe(true);
  });
});

// A collection created by each test, deleted through /admin/collections.
const DOOMED = "00000000-0000-4000-8000-000000000199";
const DOOMED_NAME = "مجموعة للحذف";
const COVER = "collections/e2e-delete-cover.jpg";
const NEW_COVER = "collections/e2e-delete-cover-new.jpg";
const PHOTOS = ["e2e/delete-product-1.jpg", "e2e/delete-product-2.jpg", "e2e/delete-product-3.jpg"];
const TEST_FILES = [COVER, NEW_COVER, ...PHOTOS];

const upload = (file: string) => uploadFile(BUCKET, file, PHOTO_BYTES, "image/jpeg");

/** `image` is the cover as stored; `products` lists each product's photo paths (uploaded here). */
async function addDoomed(image: string | null, products: string[][]): Promise<void> {
  await api("POST", "/rest/v1/collections", {
    id: DOOMED,
    slug: "e2e-delete-me",
    name: { ar: DOOMED_NAME, en: "Delete Me" },
    description: { ar: "", en: "" },
    image,
    sort_order: -1,
    is_active: true,
  });
  for (const [i, photos] of products.entries()) {
    await api("POST", "/rest/v1/products", {
      slug: `e2e-delete-me-${i}`,
      name: { ar: `قطعة للحذف ${i}`, en: `Delete Me ${i}` },
      price: 100,
      category_id: "cat-rings",
      collection_id: DOOMED,
      images: await Promise.all(photos.map(upload)),
    });
  }
}

async function bucketFiles(): Promise<Set<string>> {
  return new Set([...(await listFiles(BUCKET, "e2e/")), ...(await listFiles(BUCKET, "collections/"))]);
}

/** Opens the admin screen and records every file-removal request it sends to Storage. */
async function openCollections(page: Page, context: BrowserContext) {
  await signInCookie(context, USERS.admin);
  const tracker = new Tracker(page);
  const removals: string[][] = [];
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    if (request.method() === "DELETE" && request.url() === `${SUPABASE_URL}/storage/v1/object/${BUCKET}`) {
      removals.push((request.postDataJSON() as { prefixes: string[] }).prefixes);
    }
  });
  await open(page, tracker, "/admin/collections");
  return { tracker, removals, errors };
}

/** Presses delete on the test collection, confirms, and returns the toast that answers. */
async function deleteDoomed(page: Page, tracker: Tracker): Promise<string> {
  const card = page.locator("div.group").filter({ hasText: DOOMED_NAME });
  await card.getByRole("button", { name: ar("delete") }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: ar("delete") }).click();
  const toast = page.locator("[data-sonner-toast]").first();
  await toast.waitFor();
  await tracker.settle(page);
  return (await toast.innerText()).trim();
}

const rows = (table: string, where = "true") => Number(sql(`select count(*) from public.${table} where ${where}`));

/** The fixture's own collections, products and files are all still there. */
async function expectFixtureUntouched(): Promise<void> {
  expect(rows("collections")).toBe(3);
  expect(rows("products")).toBe(12);
  const files = await bucketFiles();
  for (const file of FIXTURE_FILES) expect(files.has(file), file).toBe(true);
}

const sorted = (paths: string[]) => [...paths].sort();

test.describe("CP1b deleting a collection", () => {
  test.beforeEach(async () => {
    await reset();
    await removeFiles(BUCKET, TEST_FILES);
  });

  test.afterEach(async () => {
    await removeFiles(BUCKET, TEST_FILES);
  });

  test("CP1b deleting a collection removes its cover and its products' photos", async ({ page, context }) => {
    const cover = await upload(COVER);
    await addDoomed(cover, [[PHOTOS[0], PHOTOS[1]], [PHOTOS[2]], []]);
    const { tracker, removals, errors } = await openCollections(page, context);
    const toast = await deleteDoomed(page, tracker);

    const files = await bucketFiles();
    const productPhotoLeft = PHOTOS.some((file) => files.has(file));
    const coverLeft = files.has(COVER);
    record("CP1", "collection deleted from the admin: its product's photo is still in storage", productPhotoLeft);
    record("CP1", "collection deleted from the admin: its cover is still in storage", coverLeft);
    record("CP1", "collection with cover and 3 products deleted: storage removal requests", JSON.stringify(removals));

    expect(toast).toContain("تم حذف المجموعة");
    expect(toast).toContain("3");
    expect(rows("collections", `id = '${DOOMED}'`)).toBe(0);
    expect(rows("products", `collection_id = '${DOOMED}'`)).toBe(0);
    expect(productPhotoLeft).toBe(false);
    expect(errors).toEqual([]);
    await expectFixtureUntouched();
    if (reached(1)) {
      expect(coverLeft).toBe(false);
      expect(removals).toHaveLength(1);
      expect(sorted(removals[0])).toEqual(sorted([...PHOTOS, COVER]));
    }
  });

  test("CP1b a collection with a cover and no products removes the cover", async ({ page, context }) => {
    await addDoomed(await upload(COVER), []);
    const { tracker, removals, errors } = await openCollections(page, context);
    const toast = await deleteDoomed(page, tracker);

    const coverLeft = (await bucketFiles()).has(COVER);
    record("CP1", "collection with a cover and no products deleted: cover still in storage", coverLeft);
    expect(toast).toBe("تم الحذف");
    expect(rows("collections", `id = '${DOOMED}'`)).toBe(0);
    expect(errors).toEqual([]);
    await expectFixtureUntouched();
    if (reached(1)) {
      expect(coverLeft).toBe(false);
      expect(removals).toEqual([[COVER]]);
    }
  });

  test("CP1b a collection without a cover removes only its products' photos", async ({ page, context }) => {
    await addDoomed(null, [[PHOTOS[0]]]);
    const { tracker, removals, errors } = await openCollections(page, context);
    await deleteDoomed(page, tracker);

    expect(rows("collections", `id = '${DOOMED}'`)).toBe(0);
    expect((await bucketFiles()).has(PHOTOS[0])).toBe(false);
    expect(removals).toEqual([[PHOTOS[0]]]);
    expect(errors).toEqual([]);
    await expectFixtureUntouched();
  });

  test("CP1b a collection with no cover and no products sends no removal", async ({ page, context }) => {
    await addDoomed(null, []);
    const { tracker, removals, errors } = await openCollections(page, context);
    const toast = await deleteDoomed(page, tracker);

    expect(toast).toBe("تم الحذف");
    expect(rows("collections", `id = '${DOOMED}'`)).toBe(0);
    expect(removals).toEqual([]);
    expect(errors).toEqual([]);
    await expectFixtureUntouched();
  });

  for (const [kind, image] of [
    ["an old base64 cover", "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="],
    ["a cover from the site's own files", "/necklaces.png"],
  ] as const) {
    test(`CP1b ${kind} is skipped and the products' photos still go`, async ({ page, context }) => {
      await addDoomed(image, [[PHOTOS[0]]]);
      const { tracker, removals, errors } = await openCollections(page, context);
      const toast = await deleteDoomed(page, tracker);

      record("CP1", `collection with ${kind} deleted: storage removal requests`, JSON.stringify(removals));
      expect(toast).toContain("تم حذف المجموعة");
      expect(rows("collections", `id = '${DOOMED}'`)).toBe(0);
      expect((await bucketFiles()).has(PHOTOS[0])).toBe(false);
      expect(removals).toEqual([[PHOTOS[0]]]);
      expect(errors).toEqual([]);
      await expectFixtureUntouched();
    });
  }

  test("CP1b a failed delete keeps the collection, its products and every file", async ({ page, context }) => {
    await addDoomed(await upload(COVER), [[PHOTOS[0]]]);
    const { tracker, removals, errors } = await openCollections(page, context);
    await page.route(`${SUPABASE_URL}/rest/v1/rpc/delete_collection_cascade`, (route) =>
      route.fulfill({
        status: 500,
        contentType: "application/json",
        headers: { "access-control-allow-origin": "*" },
        body: '{"message":"e2e forced failure"}',
      }),
    );
    const toast = await deleteDoomed(page, tracker);

    const files = await bucketFiles();
    expect(toast).toBe("تعذّر الحذف");
    expect(rows("collections", `id = '${DOOMED}'`)).toBe(1);
    expect(rows("products", `collection_id = '${DOOMED}'`)).toBe(1);
    expect(files.has(COVER)).toBe(true);
    expect(files.has(PHOTOS[0])).toBe(true);
    expect(removals).toEqual([]);
    expect(errors).toEqual([]);
    await expect(page.locator("div.group").filter({ hasText: DOOMED_NAME })).toHaveCount(1);
  });

  test("CP1b a failed file removal still completes the delete", async ({ page, context }) => {
    await addDoomed(await upload(COVER), [[PHOTOS[0]]]);
    const { tracker, removals, errors } = await openCollections(page, context);
    await page.route(`${SUPABASE_URL}/storage/v1/object/${BUCKET}`, (route) =>
      route.request().method() === "DELETE"
        ? route.fulfill({
            status: 500,
            contentType: "application/json",
            headers: { "access-control-allow-origin": "*" },
            body: '{"message":"e2e forced failure"}',
          })
        : route.continue(),
    );
    const toast = await deleteDoomed(page, tracker);

    const files = await bucketFiles();
    expect(toast).toContain("تم حذف المجموعة");
    expect(rows("collections", `id = '${DOOMED}'`)).toBe(0);
    expect(rows("products", `collection_id = '${DOOMED}'`)).toBe(0);
    await expect(page.locator("div.group").filter({ hasText: DOOMED_NAME })).toHaveCount(0);
    expect(files.has(PHOTOS[0])).toBe(true);
    expect(errors).toEqual([]);
    if (reached(1)) expect(sorted(removals.flat())).toEqual(sorted([PHOTOS[0], COVER]));
  });

  test("CP1b a cover replaced on another device after the screen opened", async ({ page, context }) => {
    await addDoomed(await upload(COVER), []);
    const { tracker, removals, errors } = await openCollections(page, context);
    // Another device saves a new cover; this screen still holds the old one.
    await api("PATCH", `/rest/v1/collections?id=eq.${DOOMED}`, { image: await upload(NEW_COVER) });
    await deleteDoomed(page, tracker);

    const files = await bucketFiles();
    record("CP1", "cover replaced elsewhere, then deleted here: old cover still in storage", files.has(COVER));
    record("CP1", "cover replaced elsewhere, then deleted here: new cover still in storage", files.has(NEW_COVER));
    expect(rows("collections", `id = '${DOOMED}'`)).toBe(0);
    expect(errors).toEqual([]);
    await expectFixtureUntouched();
    if (reached(1)) {
      expect(files.has(COVER)).toBe(false);
      expect(removals).toEqual([[COVER]]);
    }
  });
});
