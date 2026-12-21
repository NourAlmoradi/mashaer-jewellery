import { expect, test, type Browser, type Page } from "@playwright/test";
import { BASE_URL } from "./support/env";
import { SPLASH_COOKIE } from "./support/splash";

// Default language: English until the visitor picks one.

const htmlLang = (page: Page) =>
  page.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir }));

/** A visitor with the splash off and the given locale cookie (none = first visit). Browser language is Arabic. */
const visitor = (browser: Browser, locale?: string) =>
  browser.newContext({
    baseURL: BASE_URL,
    locale: "ar-AE",
    storageState: {
      cookies: [
        SPLASH_COOKIE,
        ...(locale ? [{ ...SPLASH_COOKIE, name: "mashaer-locale", value: locale }] : []),
      ],
      origins: [],
    },
  });

test("a first visit is in English, whatever the browser language", async ({ browser }) => {
  const context = await visitor(browser);
  const page = await context.newPage();
  await page.goto("/about");
  expect(await htmlLang(page)).toEqual({ lang: "en", dir: "ltr" });
  await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
  await context.close();
});

test("a first visit to a missing page gets the English 404", async ({ browser }) => {
  const context = await visitor(browser);
  const page = await context.newPage();
  await page.goto("/no-such-page");
  await expect(page.getByRole("heading", { name: "This page couldn't be found" })).toBeVisible();
  await context.close();
});

test("choosing Arabic switches at once and survives a reload", async ({ browser }) => {
  const context = await visitor(browser);
  const page = await context.newPage();
  await page.goto("/about");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "ع" }).click();
  expect(await htmlLang(page)).toEqual({ lang: "ar", dir: "rtl" });
  await page.reload();
  expect(await htmlLang(page)).toEqual({ lang: "ar", dir: "rtl" });
  await context.close();
});

for (const [cookie, expected] of [["ar", "ar"], ["en", "en"], ["fr", "en"]] as const) {
  test(`a saved locale cookie "${cookie}" renders ${expected}`, async ({ browser }) => {
    const context = await visitor(browser, cookie);
    const page = await context.newPage();
    await page.goto("/about");
    expect((await htmlLang(page)).lang).toBe(expected);
    await context.close();
  });
}
