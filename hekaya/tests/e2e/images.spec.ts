import fs from "node:fs";
import path from "node:path";
import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";
import { ar, open, putInCart, signInCookie, Tracker } from "./support/app";
import { fillAddress, nextButton } from "./support/checkout";
import { api, publicUrl, removeFiles, uploadFile } from "./support/db";
import { BASE_URL, LABEL, reached } from "./support/env";
import { record } from "./support/record";
import { ORDERS, USERS, photoUrl, product, reset } from "./support/seed";
import { SPLASH_OFF } from "./support/splash";

// Product photos: where they come from, how heavy they are, and the card shape.

test.beforeAll(async () => {
  await reset();
});

const SHOTS = path.join(__dirname, "results", "shots");

/** Bytes of every product photo the page downloads, from Supabase storage or Next's image optimizer. */
function watchPhotoBytes(page: Page): { total: () => number; files: () => number } {
  let bytes = 0;
  let files = 0;
  page.on("response", async (response) => {
    const url = response.url();
    if (!url.includes("/storage/v1/object/public/product-images/") && !url.includes("/_next/image")) return;
    if (url.includes("/_next/image") && !url.includes("product-images")) return;
    const body = await response.body().catch(() => null);
    if (!body) return;
    bytes += body.length;
    files++;
  });
  return { total: () => bytes, files: () => files };
}

type Served = { src: string; optimized: boolean; width: number | null; quality: number | null; kb: number };

/** The file the browser chose for an image, and its size. */
async function served(page: Page, img: Locator): Promise<Served> {
  await expect(img).toBeVisible();
  await expect.poll(() => img.evaluate((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0)).toBe(true);
  const src = await img.evaluate((el) => (el as HTMLImageElement).currentSrc);
  const url = new URL(src);
  const optimized = url.pathname === "/_next/image";
  const response = await page.request.get(src);
  expect(response.status(), src).toBe(200);
  return {
    src,
    optimized,
    width: optimized ? Number(url.searchParams.get("w")) : null,
    quality: optimized ? Number(url.searchParams.get("q")) : null,
    kb: Math.round((await response.body()).length / 1024),
  };
}

const describe = (s: Served) => (s.optimized ? `${s.width}w q${s.quality} ${s.kb} KB` : `original file ${s.kb} KB`);

const PROFILES = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
} as const;

/** A context for a device profile, with the same site settings the config gives every test. */
const newDevice = (browser: Browser, profile: keyof typeof PROFILES) =>
  browser.newContext({ ...PROFILES[profile], baseURL: BASE_URL, locale: "ar-AE", bypassCSP: true, storageState: SPLASH_OFF });

type Place = { name: string; quality: number; find: (page: Page, tracker: Tracker) => Promise<Locator> };

const PLACES: Place[] = [
  {
    name: "product card",
    quality: 95,
    find: async (page, tracker) => {
      await open(page, tracker, "/products");
      return page.getByAltText(product(1).en, { exact: true }).first();
    },
  },
  {
    name: "product page main photo",
    quality: 95,
    find: async (page, tracker) => {
      await open(page, tracker, `/product/${product(1).slug}`);
      return page.getByAltText(product(1).ar, { exact: true });
    },
  },
  {
    name: "product page thumbnail",
    quality: 95,
    find: async (page, tracker) => {
      await open(page, tracker, `/product/${product(1).slug}`);
      return page.getByAltText(`${product(1).ar} 4`, { exact: true });
    },
  },
  {
    name: "cart drawer",
    quality: 95,
    find: async (page, tracker) => {
      await open(page, tracker, "/about");
      await page.locator(`header button[aria-label="${ar("nav_cart")}"]`).click();
      return page.locator("aside").getByAltText(product(1).ar, { exact: true });
    },
  },
  {
    name: "checkout summary",
    quality: 95,
    find: async (page, tracker) => {
      await open(page, tracker, "/checkout");
      await fillAddress(page, USERS.a);
      await nextButton(page).click();
      return page.locator("main").getByAltText(product(1).ar, { exact: true });
    },
  },
  {
    name: "account wishlist",
    quality: 95,
    find: async (page, tracker) => {
      await open(page, tracker, "/account?tab=wishlist");
      return page.locator("main").getByAltText(product(1).en, { exact: true });
    },
  },
  {
    name: "order confirmation",
    quality: 95,
    find: async (page, tracker) => {
      await open(page, tracker, `/order-confirmation/${ORDERS.aPending}`);
      return page.locator("main").getByAltText(product(1).ar, { exact: true }).first();
    },
  },
  {
    name: "/collections cover",
    quality: 90,
    find: async (page, tracker) => {
      await open(page, tracker, "/collections");
      return page.locator("main a[href^='/products?collection='] img").first();
    },
  },
];

/** Each place in a fresh browser: a copy cached by an earlier place would otherwise be reused. */
async function measurePlaces(browser: Browser, profile: keyof typeof PROFILES): Promise<void> {
  for (const place of PLACES) {
    const context = await newDevice(browser, profile);
    try {
      await signInCookie(context, USERS.a);
      await putInCart(context, [product(1)]);
      const page = await context.newPage();
      const shot = await served(page, await place.find(page, new Tracker(page)));
      record("S24", `${profile}: ${place.name}`, describe(shot));
      if (reached(7)) {
        expect(shot.optimized, `${profile} ${place.name} goes through the optimiser`).toBe(true);
        expect(shot.quality, `${profile} ${place.name} quality`).toBe(place.quality);
      }
    } finally {
      await context.close();
    }
  }
}

test("S24 product photos on the products page and the product page", { tag: "@cp7" }, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const tracker = new Tracker(page);

  const grid = watchPhotoBytes(page);
  await open(page, tracker, "/products");
  const cardSources = await page.locator("main a[href^='/product/'] img").evaluateAll((imgs) =>
    imgs.slice(0, 4).map((img) => (img as HTMLImageElement).currentSrc),
  );
  const optimized = cardSources.every((src) => src.includes("/_next/image"));
  record("S24", "phone, /products: card photos go through the image optimizer", optimized, cardSources.slice(0, 2));
  record("S24", "phone, /products: product photo files downloaded", grid.files());
  record("S24", "phone, /products: product photo KB downloaded", Math.round(grid.total() / 1024));

  const detail = watchPhotoBytes(page);
  await open(page, tracker, `/product/${product(1).slug}`);
  record("S24", "phone, product page with 4 photos: product photo files downloaded", detail.files());
  record("S24", "phone, product page with 4 photos: product photo KB downloaded", Math.round(detail.total() / 1024));
  if (reached(7)) expect(optimized).toBe(true);
});

test("S24 every place a product photo appears, on a phone", { tag: "@cp7" }, async ({ browser }) => {
  await measurePlaces(browser, "phone");
});

test("S24 every place a product photo appears, on a desktop", { tag: "@cp7" }, async ({ browser }) => {
  await measurePlaces(browser, "desktop");
});

test("S24 a product with no photo keeps its drawn placeholder", { tag: "@cp7" }, async ({ page }) => {
  const tracker = new Tracker(page);
  await open(page, tracker, `/product/${product(9).slug}`);
  const frame = page.locator("main .aspect-square").first();
  const photos = await frame.locator("img").count();
  const drawn = await frame.locator("svg").count();
  record("S24", "product with no photo: photos / drawn placeholders on its page", `${photos} / ${drawn}`);
  expect(photos).toBe(0);
  expect(drawn).toBeGreaterThan(0);
});

test("S25 the product card shape", { tag: "@cp7" }, async ({ browser }) => {
  for (const profile of ["phone", "desktop"] as const) {
    const context = await newDevice(browser, profile);
    const page = await context.newPage();
    const tracker = new Tracker(page);
    await open(page, tracker, "/products");
    const box = await page.locator("main a[href^='/product/'] img").first().evaluate((img) => {
      const frame = img.parentElement as HTMLElement;
      return { width: frame.clientWidth, height: frame.clientHeight };
    });
    record("S25", `${profile}, /products: card photo frame (width x height, CSS px)`, `${box.width} x ${box.height}`);
    if (reached(7)) expect(box.width).toBe(box.height);

    if (profile === "phone") {
      // For the owner: the same views from the old and the new build, side by side.
      fs.mkdirSync(SHOTS, { recursive: true });
      await page.locator("main a[href^='/product/']").first().screenshot({ path: path.join(SHOTS, `${LABEL}-card.png`) });
      await open(page, tracker, `/product/${product(1).slug}`);
      const main = page.getByAltText(product(1).ar, { exact: true });
      await expect.poll(() => main.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
      await main.screenshot({ path: path.join(SHOTS, `${LABEL}-product.png`) });
    }
    await context.close();
  }
});

test("S24 a replaced photo shows everywhere after a reload", { tag: "@cp7" }, async ({ page, context }) => {
  const replacement = `e2e/replaced-${Date.now()}.jpg`;
  const bytes = fs.readFileSync(path.resolve(__dirname, "../../public/earrings.png"));
  const url = await uploadFile("product-images", replacement, bytes, "image/jpeg");
  try {
    await api("PATCH", `/rest/v1/products?id=eq.${product(1).id}`, {
      images: [url, photoUrl("bracelets"), photoUrl("earrings"), photoUrl("child")],
    });
    await putInCart(context, [product(1)]);
    const tracker = new Tracker(page);
    const shows = (s: Served) => decodeURIComponent(s.src).includes(replacement);

    await open(page, tracker, "/products");
    const card = await served(page, page.getByAltText(product(1).en, { exact: true }).first());
    await open(page, tracker, `/product/${product(1).slug}`);
    const main = await served(page, page.getByAltText(product(1).ar, { exact: true }));
    await page.locator(`header button[aria-label="${ar("nav_cart")}"]`).click();
    const cart = await served(page, page.locator("aside").getByAltText(product(1).ar, { exact: true }));

    record("S24", "photo replaced: card / product page / cart show the new file", `${shows(card)} / ${shows(main)} / ${shows(cart)}`);
    expect(shows(card)).toBe(true);
    expect(shows(main)).toBe(true);
    expect(shows(cart)).toBe(true);
    expect(publicUrl("product-images", replacement)).toBe(url);
  } finally {
    await removeFiles("product-images", [replacement]);
    await reset();
  }
});
