import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { ar, open, signInCookie, Tracker } from "./support/app";
import { api } from "./support/db";
import { SUPABASE_URL } from "./support/env";
import { USERS, product, reset } from "./support/seed";

// The product form in the admin, while a photo is still uploading or a save is still running.

test.beforeEach(async ({ page }) => {
  await reset();
  await signInCookie(page.context(), USERS.admin);
  await open(page, new Tracker(page), "/admin/products");
});

const PHOTO = path.resolve(__dirname, "../../public/child.png");
const UPLOADS = `${SUPABASE_URL}/storage/v1/object/product-images/**`;

const edit = (page: Page, n: number) =>
  page.locator("tr").filter({ hasText: product(n).en }).getByRole("button", { name: ar("edit") }).click();
const save = (page: Page) => page.getByRole("button", { name: "حفظ", exact: true });
const photos = (page: Page) => page.locator("div.fixed img");
const saved = (slug: string) =>
  api<{ images: string[] }[]>("GET", `/rest/v1/products?slug=eq.${slug}&select=images`);

/** Keeps the page's requests of one method waiting until the returned function is called. */
async function hold(page: Page, url: string, method: string): Promise<() => void> {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(url, async (route) => {
    if (route.request().method() === method) await held;
    await route.fallback();
  });
  return () => release();
}

test("Save waits for a photo that is still uploading", async ({ page }) => {
  const finish = await hold(page, UPLOADS, "POST");
  await edit(page, 9);
  await page.locator('input[type="file"]').setInputFiles(PHOTO);
  await expect(save(page)).toBeDisabled();
  finish();
  await expect(photos(page)).toHaveCount(1);
  await save(page).click();
  await expect(page.getByText("تم الحفظ")).toBeVisible();
  expect((await saved(product(9).slug))[0].images).toHaveLength(1);
});

test("a photo that finishes uploading after its form closed does not reach the next product", async ({ page }) => {
  const finish = await hold(page, UPLOADS, "POST");
  await edit(page, 9);
  await page.locator('input[type="file"]').setInputFiles(PHOTO);
  await expect(save(page)).toBeDisabled();
  await page.getByRole("button", { name: ar("back"), exact: true }).click();
  await edit(page, 5);
  await expect(photos(page)).toHaveCount(1);

  const removed = page.waitForRequest((request) => request.method() === "DELETE" && request.url().includes("/storage/v1/object/product-images"));
  finish();
  await removed;
  await expect(photos(page)).toHaveCount(1);
  await expect(save(page)).toBeEnabled();
});

test("pressing Save again, or clicking outside, while a new product is being saved changes nothing", async ({ page }) => {
  const finish = await hold(page, `${SUPABASE_URL}/rest/v1/products*`, "POST");
  await page.getByRole("button", { name: ar("add_product") }).click();
  const field = (label: string) => page.locator("label", { hasText: label }).locator("..").locator("input").first();
  await field(`${ar("product_name")} (AR)`).fill("خاتم التجربة");
  await field(`${ar("product_name")} (EN)`).fill("Trial Ring");
  await page.locator('div.fixed input[type="number"]').first().fill("250");
  await save(page).click();
  await expect(save(page)).toBeDisabled();
  await page.mouse.click(5, 400);
  await expect(save(page)).toBeVisible();
  finish();
  await expect(page.getByText("تم الحفظ")).toBeVisible();
  await expect(save(page)).toHaveCount(0);
  expect(await saved("trial-ring")).toHaveLength(1);
  expect(await saved("trial-ring-2")).toHaveLength(0);
});
