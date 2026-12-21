import { expect, test, type Page } from "@playwright/test";
import { SPLASH_COOKIE } from "./support/splash";

// S29: the home page seam, where gold dust draws the emblem. Needs no data, so nothing is seeded.

const DIVIDER = "[data-phase]";
const EMBLEM_FILE = /\/_next\/static\/media\/emblem[^/]*\.webp/;

const divider = (page: Page) => page.locator(DIVIDER);

/** Brings the seam to the middle of the screen, the way a visitor scrolls to it. */
async function scrollToSeam(page: Page): Promise<void> {
  await divider(page).evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
}

function emblemFiles(page: Page): string[] {
  const files: string[] = [];
  page.on("request", (request) => {
    if (EMBLEM_FILE.test(request.url())) files.push(request.url());
  });
  return files;
}

const metalOpacity = (page: Page) => page.locator("[data-metal]").evaluate((el) => Number(getComputedStyle(el).opacity));

test("S29 the emblem loads only near the seam, then the scene plays on every way down", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  const files = emblemFiles(page);

  await page.goto("/");
  await page.waitForLoadState("load");
  await expect(divider(page)).toHaveAttribute("data-phase", "waiting");
  expect(files, "emblem files before scrolling").toEqual([]);

  await divider(page).evaluate((el) => el.scrollIntoView({ block: "end", behavior: "instant" }));
  await expect.poll(() => new Set(files).size, { message: "emblem, stone and star" }).toBe(3);
  await page.waitForTimeout(1000);
  await expect(divider(page), "at the bottom edge it still waits").toHaveAttribute("data-phase", "waiting");

  await scrollToSeam(page);
  await expect(divider(page)).toHaveAttribute("data-phase", "playing");
  expect(await metalOpacity(page), "the finished emblem waits for the drawing").toBe(0);

  await expect.poll(() => metalOpacity(page), { timeout: 10_000 }).toBe(1);
  await expect(page.locator("[data-wire]")).toBeHidden();

  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  await expect(divider(page)).toHaveAttribute("data-offscreen", "");
  await scrollToSeam(page);
  await expect(divider(page)).not.toHaveAttribute("data-offscreen", "");
  expect(await metalOpacity(page), "coming up from below does not replay it").toBe(1);

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(divider(page)).toHaveAttribute("data-phase", "waiting");
  await scrollToSeam(page);
  await expect(divider(page)).toHaveAttribute("data-phase", "playing");
  expect(await metalOpacity(page), "coming down again replays it").toBe(0);
  expect(errors).toEqual([]);
});

test("S29 reduced motion shows the still emblem and runs no canvas", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await scrollToSeam(page);
  await expect(divider(page)).toHaveAttribute("data-phase", "still");
  expect(await metalOpacity(page)).toBe(1);
  await expect(divider(page).locator("canvas")).toHaveCount(0);
});

for (const [locale, width] of [["ar", 360], ["en", 1440]] as const) {
  test(`S29 the seam fits and matches its neighbours: ${locale} at ${width}px`, async ({ page, context }) => {
    await context.addCookies([{ ...SPLASH_COOKIE, name: "mashaer-locale", value: locale }]);
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await scrollToSeam(page);
    await expect(divider(page)).toHaveAttribute("data-phase", "playing");

    const seam = await divider(page).evaluate((el) => {
      const colour = (node: Element | null) => (node ? getComputedStyle(node).backgroundColor : "");
      const emblem = el.querySelector("svg")!.getBoundingClientRect();
      return {
        background: getComputedStyle(el).backgroundImage,
        above: colour(el.previousElementSibling),
        below: colour(el.nextElementSibling),
        offCentre: Math.abs(emblem.left + emblem.width / 2 - document.documentElement.clientWidth / 2),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    expect(seam.background).toContain(seam.above);
    expect(seam.background).toContain(seam.below);
    expect(seam.offCentre).toBeLessThan(1);
    expect(seam.overflow).toBe(0);
  });
}
