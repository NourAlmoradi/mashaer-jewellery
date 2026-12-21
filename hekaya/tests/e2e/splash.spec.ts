import fs from "node:fs";
import path from "node:path";
import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { BASE_URL, LABEL, reached } from "./support/env";
import { record } from "./support/record";
import { signInCookie } from "./support/app";
import { TOKENS, USERS, reset } from "./support/seed";
import { FIRST_VISIT, SPLASH_COOKIE } from "./support/splash";

// S27: the logo splash on every entry from outside the site.

test.use({ storageState: FIRST_VISIT });

test.beforeAll(async () => {
  await reset();
});

const SPLASH = "[data-splash]";
// Recordings, filmstrips and paint timings are for showing the owner, not for guarding behaviour.
const MEDIA = process.env.E2E_MEDIA === "1";
const ONLY_ON_REQUEST = "Runs only with E2E_MEDIA=1";
const SHOTS = path.join(__dirname, "results", "shots");

/** Counts splash elements each page adds, and when its exit started (ms after navigation). */
async function watchSplash(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const seen = new WeakSet<Element>();
    const state = { seen: 0, exitAt: -1, goneAt: -1 };
    (window as unknown as { __splash: typeof state }).__splash = state;
    new MutationObserver(() => {
      const el = document.querySelector("[data-splash]");
      if (!el) {
        if (state.seen && state.goneAt < 0) state.goneAt = performance.now();
        return;
      }
      if (!seen.has(el)) {
        seen.add(el);
        state.seen++;
      }
      if (el.getAttribute("data-splash") === "exit" && state.exitAt < 0) state.exitAt = performance.now();
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-splash"] });
  });
}

const splashState = (page: Page) =>
  page.evaluate(() => (window as unknown as { __splash: { seen: number; exitAt: number; goneAt: number } }).__splash);

/** Splashes shown on the current page, once it has gone. */
async function settled(page: Page): Promise<number> {
  await page.waitForLoadState("load");
  await expect(page.locator(SPLASH)).toHaveCount(0, { timeout: 8000 });
  return (await splashState(page)).seen;
}

const typed = async (page: Page, url: string) => {
  await page.goto(url, { waitUntil: "load" });
  return settled(page);
};

test("S27 typing the address shows it, every time", { tag: "@cp8" }, async ({ page, context }) => {
  await watchSplash(context);
  const first = await typed(page, "/");
  const again = await typed(page, "/products");
  record("S27", "address typed: splash shown", first);
  record("S27", "address typed again a moment later: splash shown", again);
  if (reached(8)) {
    expect(first).toBe(1);
    expect(again).toBe(1);
  }
});

test("S27 a link on another site shows it", { tag: "@cp8" }, async ({ page, context }) => {
  await watchSplash(context);
  await page.route("http://elsewhere.test/**", (route) =>
    route.fulfill({ contentType: "text/html", body: `<a id="go" href="${BASE_URL}/products">Mashaer</a>` }),
  );
  await page.goto("http://elsewhere.test/");
  await page.click("#go");
  await page.waitForURL("**/products");
  const seen = await settled(page);
  record("S27", "link from another site: splash shown", seen);
  if (reached(8)) expect(seen).toBe(1);
});

test("S27 moving inside the site, reloading or being redirected by it never shows it", { tag: "@cp8" }, async ({ page, context }) => {
  await watchSplash(context);
  await typed(page, "/");
  await page.locator('header a[href="/account"]').first().click();
  await page.waitForURL("**/account");
  await page.waitForTimeout(1200);
  const clientMove = (await splashState(page)).seen;
  await page.evaluate(() => location.assign("/products"));
  await page.waitForURL("**/products");
  const fullLoadInside = await settled(page);
  await page.reload();
  const reload = await settled(page);
  record("S27", "client-side move after the first open: splashes on that page in total", clientMove);
  record("S27", "full page load started by the site (location.assign): splash shown", fullLoadInside);
  record("S27", "reload of that page: splash shown", reload);
  if (reached(8)) expect(clientMove).toBe(1);
  expect(fullLoadInside).toBe(0);
  expect(reload).toBe(0);
});

test("S27 the off cookie keeps it away", { tag: "@cp8" }, async ({ page, context }) => {
  await watchSplash(context);
  await context.addCookies([SPLASH_COOKIE]);
  const seen = await typed(page, "/");
  record("S27", "with the off cookie: splash shown", seen);
  expect(seen).toBe(0);
});

test("S27 an admin on /admin never sees it", { tag: "@cp8" }, async ({ page, context }) => {
  await signInCookie(context, USERS.admin);
  await watchSplash(context);
  await page.goto("/admin", { waitUntil: "load" });
  await page.waitForTimeout(1500);
  const stayed = new URL(page.url()).pathname;
  const seen = (await splashState(page)).seen;
  record("S27", `admin opens /admin (ends on ${stayed}): splash shown`, seen);
  expect(stayed).toBe("/admin");
  expect(seen).toBe(0);
});

test("S27 a visitor sent from /admin to sign in sees it there", { tag: "@cp8" }, async ({ page, context }) => {
  await watchSplash(context);
  // The admin layout redirects on the server, so /account is the visitor's entry page.
  const seen = await typed(page, "/admin");
  record("S27", `visitor opens /admin, the server sends them to ${new URL(page.url()).pathname}: splash shown`, seen);
  expect(new URL(page.url()).pathname).toBe("/account");
  if (reached(8)) expect(seen).toBe(1);
});

test("S27 a memory page opened from a QR shows it", { tag: "@cp8" }, async ({ page, context }) => {
  await watchSplash(context);
  const seen = await typed(page, `/memory/${TOKENS.aPending}`);
  record("S27", "memory page opened from a QR: splash shown", seen);
  if (reached(8)) expect(seen).toBe(1);
});

async function noScriptPage(browser: Browser): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ baseURL: BASE_URL, locale: "ar-AE", javaScriptEnabled: false, storageState: FIRST_VISIT });
  return { context, page: await context.newPage() };
}

const veilStyle = (page: Page) =>
  page.evaluate(() => {
    const veil = document.querySelector("[data-splash]")?.firstElementChild;
    if (!veil) return null;
    const s = getComputedStyle(veil);
    return { opacity: s.opacity, visibility: s.visibility, animation: s.animationName, duration: s.animationDuration };
  });

const headerLogoOpacity = (page: Page) =>
  page.evaluate(() => {
    const logo = document.querySelector("header [data-site-logo]");
    return logo ? getComputedStyle(logo).opacity : "(none)";
  });

test("S27 without JavaScript it still leaves on its own, and the header logo comes back", { tag: "@cp8" }, async ({ browser }) => {
  const { context, page } = await noScriptPage(browser);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const early = await veilStyle(page);
  const logoEarly = await headerLogoOpacity(page);
  const skip = await page.locator("[data-splash-skip]").count();
  await page.waitForTimeout(6200);
  const late = await veilStyle(page);
  const logoLate = await headerLogoOpacity(page);
  record("S27", "no JavaScript, at first paint: veil opacity / header logo opacity / skip buttons", `${early?.opacity ?? "(none)"} / ${logoEarly} / ${skip}`);
  record("S27", "no JavaScript, 6.2 s later: veil opacity, visibility / header logo opacity", late ? `${late.opacity}, ${late.visibility} / ${logoLate}` : `(none) / ${logoLate}`);
  await context.close();
  expect(skip).toBe(0);
  expect(logoLate).toBe("1");
  if (reached(8)) {
    expect(early?.opacity).toBe("1");
    expect(logoEarly).toBe("0");
    expect(late?.opacity).toBe("0");
    expect(late?.visibility).toBe("hidden");
  }
});

test("S27 taps reach the page through the splash from the first frame", { tag: "@cp8" }, async ({ browser }) => {
  const { context, page } = await noScriptPage(browser);
  await page.goto("/about", { waitUntil: "domcontentloaded" });
  const link = page.locator('header a[href="/account"]').first();
  const box = await link.boundingBox();
  const hit = await page.evaluate(
    ({ x, y }) => {
      const el = document.elementFromPoint(x, y);
      return { onSplash: !!el?.closest("[data-splash]"), splashShown: !!document.querySelector("[data-splash]") };
    },
    { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 },
  );
  await link.click();
  await page.waitForURL("**/account");
  record("S27", "tap on a header link while the splash covers it: splash present / tap hit the splash", `${hit.splashShown} / ${hit.onSplash}`);
  await context.close();
  expect(hit.onSplash).toBe(false);
  if (reached(8)) expect(hit.splashShown).toBe(true);
});

test("S27 reduced motion: nothing moves, a short fade", { tag: "@cp8" }, async ({ browser }) => {
  const context = await browser.newContext({ baseURL: BASE_URL, locale: "ar-AE", reducedMotion: "reduce", storageState: FIRST_VISIT });
  const page = await context.newPage();
  await page.goto("/", { waitUntil: "commit" });
  const shown = await page.waitForSelector(SPLASH, { state: "attached", timeout: 8000 }).catch(() => null);
  const line = shown
    ? await page.evaluate(() => {
        const s = getComputedStyle(document.querySelector("[data-splash] path")!);
        return `${s.animationName} / dashoffset ${s.strokeDashoffset}`;
      })
    : "(none)";
  const exit = shown ? await page.waitForSelector('[data-splash="exit"]', { timeout: 8000 }).then(() => veilStyle(page)).catch(() => null) : null;
  record("S27", "reduced motion: thread animation / dash offset", line);
  record("S27", "reduced motion: exit animation", exit ? `${exit.animation.includes("fade") ? "fade" : exit.animation} ${exit.duration}` : "(none)");
  await context.close();
  if (reached(8)) {
    expect(line).toMatch(/^none \/ dashoffset 0(px)?$/);
    expect(exit?.animation).toContain("fade");
    expect(exit?.duration).toBe("0.2s");
  }
});

test("S27 three seconds after it paints, the logo flies into the header logo while the page clears", { tag: "@cp8" }, async ({ page, context }) => {
  await watchSplash(context);
  await page.goto("/", { waitUntil: "commit" });
  const shown = await page.waitForSelector(SPLASH, { state: "attached", timeout: 8000 }).catch(() => null);
  const drawing = shown ? await page.evaluate(() => getComputedStyle(document.querySelector("[data-splash] path")!).animationName) : "(none)";
  const logoWhileShown = shown ? await headerLogoOpacity(page) : "(none)";
  const flight = shown
    ? await page.waitForSelector('[data-splash="exit"]', { timeout: 8000 }).then(() =>
        page.evaluate(() => {
          const root = document.querySelector<HTMLElement>("[data-splash]")!;
          const [veil, logo] = [root.children[0] as HTMLElement, root.children[1] as HTMLElement];
          const pick = (el: Element | null, k: string) => (el && getComputedStyle(el).animationName.includes(k) ? k : "(other)");
          const names = `${pick(veil, "fade")} / ${pick(logo, "fly")} / ${pick(document.querySelector("main"), "settle")}`;
          const headerLogoAtTakeoff = getComputedStyle(document.querySelector("header [data-site-logo]")!).opacity;
          // Jump the flight to its last frame: the logo should sit on the header logo.
          const run = logo.getAnimations().find((a) => (a as CSSAnimation).animationName?.includes("fly"));
          if (!run) return { names, offset: -1, headerLogoAtTakeoff };
          run.pause();
          run.currentTime = 749;
          const a = logo.getBoundingClientRect();
          const b = document.querySelector("header [data-site-logo]")!.getBoundingClientRect();
          const offset = Math.hypot(a.left + a.width / 2 - (b.left + b.width / 2), a.top + a.height / 2 - (b.top + b.height / 2));
          run.play();
          return { names, offset: Math.round(offset), headerLogoAtTakeoff };
        }),
      ).catch(() => ({ names: "(none)", offset: -1, headerLogoAtTakeoff: "(none)" }))
    : { names: "(none)", offset: -1, headerLogoAtTakeoff: "(none)" };
  const paint = await page.evaluate(() => performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0);
  const exitAt = Math.round((await splashState(page)).exitAt - paint);
  await expect(page.locator(SPLASH)).toHaveCount(0, { timeout: 8000 });
  const logoAfter = await headerLogoOpacity(page);
  record("S27", "thread animation while shown", drawing.includes("draw") ? "draw" : drawing);
  record("S27", "header logo opacity while shown / as the flight starts / after", `${logoWhileShown} / ${flight.headerLogoAtTakeoff} / ${logoAfter}`);
  record("S27", "exit animations: veil / logo / page", flight.names);
  record("S27", "flight end: distance from the header logo's centre (px)", flight.offset);
  record("S27", "exit started (ms after first paint; set to 3000)", exitAt);
  if (reached(8)) {
    expect(drawing).toContain("draw");
    expect(logoWhileShown).toBe("0");
    expect(flight.headerLogoAtTakeoff).toBe("0");
    expect(logoAfter).toBe("1");
    expect(flight.names).toBe("fade / fly / settle");
    expect(flight.offset).toBeGreaterThanOrEqual(0);
    expect(flight.offset).toBeLessThanOrEqual(4);
    expect(exitAt).toBeGreaterThanOrEqual(2900);
    expect(exitAt).toBeLessThan(3500);
  }
});

test("S27 skip ends it at once", { tag: "@cp8" }, async ({ page, context }) => {
  await watchSplash(context);
  await page.goto("/", { waitUntil: "commit" });
  const skip = page.locator("[data-splash-skip]");
  const appeared = await skip.waitFor({ timeout: 3000 }).then(() => true).catch(() => false);
  let reaction = -1;
  if (appeared) {
    // Timed from the click inside the page, so the test runner's own delay is not counted.
    await skip.evaluate((el) =>
      el.addEventListener("click", () => ((window as unknown as { __clickAt: number }).__clickAt = performance.now()), { capture: true }),
    );
    await skip.click();
    await page.waitForSelector('[data-splash="exit"]', { state: "attached", timeout: 2000 });
    const clickAt = await page.evaluate(() => (window as unknown as { __clickAt: number }).__clickAt);
    reaction = Math.round((await splashState(page)).exitAt - clickAt);
    await expect(page.locator(SPLASH)).toHaveCount(0, { timeout: 2000 });
  }
  record("S27", "skip button shown once the site is interactive", appeared);
  record("S27", "skip pressed: exit started after (ms)", reaction);
  if (reached(8)) {
    expect(appeared).toBe(true);
    expect(reaction).toBeGreaterThanOrEqual(0);
    expect(reaction).toBeLessThan(100);
  }
});

test("S27 first paint is no later with the splash", { tag: ["@cp8", "@media"] }, async ({ page, context }) => {
  test.skip(!MEDIA, ONLY_ON_REQUEST);
  const fcp = async () => {
    await page.goto("/", { waitUntil: "load" });
    return page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          const done = () => {
            const entry = performance.getEntriesByName("first-contentful-paint")[0];
            if (entry) resolve(entry.startTime);
            else requestAnimationFrame(done);
          };
          done();
        }),
    );
  };
  const withSplash: number[] = [];
  const without: number[] = [];
  for (let round = 0; round < 10; round++) {
    await context.clearCookies({ name: SPLASH_COOKIE.name });
    withSplash.push(await fcp());
    await context.addCookies([SPLASH_COOKIE]);
    without.push(await fcp());
  }
  const median = (xs: number[]) => Math.round([...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]);
  record("S27", "first contentful paint of /, median of 10 (ms): with splash", median(withSplash), withSplash.map(Math.round));
  record("S27", "first contentful paint of /, median of 10 (ms): without splash", median(without), without.map(Math.round));
  if (reached(8)) expect(median(withSplash)).toBeLessThanOrEqual(median(without) + 50);
});

/** The first open on a phone-sized screen, saved as a video for the owner. */
async function recordFirstOpen(browser: Browser, name: string, cpuRate: number, off = false): Promise<{ frames: number; maxGap: number; gapAt: number }> {
  fs.mkdirSync(SHOTS, { recursive: true });
  const context = await browser.newContext({
    baseURL: BASE_URL,
    locale: "ar-AE",
    storageState: off ? { cookies: [SPLASH_COOKIE], origins: [] } : FIRST_VISIT,
    viewport: { width: 390, height: 844 },
    recordVideo: { dir: SHOTS, size: { width: 390, height: 844 } },
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpuRate });
  const stamps: number[] = [];
  cdp.on("Page.screencastFrame", (frame) => {
    stamps.push(frame.metadata.timestamp ?? 0);
    void cdp.send("Page.screencastFrameAck", { sessionId: frame.sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 10, everyNthFrame: 1 });
  await page.goto("/", { waitUntil: "commit" });
  await page.waitForTimeout(4500);
  await cdp.send("Page.stopScreencast").catch(() => {});
  const video = page.video();
  await context.close();
  if (video) fs.renameSync(await video.path(), path.join(SHOTS, `${LABEL}-${name}.webm`));
  const gaps = stamps.slice(1).map((t, i) => (t - stamps[i]) * 1000);
  const longest = gaps.indexOf(Math.max(0, ...gaps));
  // When the longest gap began, in ms after the first frame of the page.
  const gapAt = longest < 0 ? 0 : Math.round((stamps[longest] - stamps[0]) * 1000);
  return { frames: stamps.length, maxGap: Math.round(Math.max(0, ...gaps)), gapAt };
}

test("S27 the first open on a phone, at normal speed and with the CPU slowed 4x", { tag: ["@cp8", "@media"] }, async ({ browser }) => {
  test.skip(!MEDIA, ONLY_ON_REQUEST);
  const normal = await recordFirstOpen(browser, "splash-phone", 1);
  const slow = await recordFirstOpen(browser, "splash-phone-cpu4", 4);
  // Control: the same load without the splash, to tell its pauses from the page's own.
  const control = await recordFirstOpen(browser, "no-splash-phone-cpu4", 4, true);
  record("S27", "phone, first open: screen frames in 4.5 s / longest gap (ms) at (ms after first frame)", `${normal.frames} / ${normal.maxGap} at ${normal.gapAt}`);
  record("S27", "phone, CPU 4x slower: screen frames in 4.5 s / longest gap (ms) at (ms after first frame)", `${slow.frames} / ${slow.maxGap} at ${slow.gapAt}`);
  record("S27", "phone, CPU 4x slower, no splash: screen frames in 4.5 s / longest gap (ms) at (ms after first frame)", `${control.frames} / ${control.maxGap} at ${control.gapAt}`);
});

test("S27 filmstrip of the splash, frame by frame", { tag: ["@cp8", "@media"] }, async ({ browser }) => {
  test.skip(!MEDIA, ONLY_ON_REQUEST);
  // No JavaScript, so the splash waits for the cap and each frame can be frozen by hand.
  const context = await browser.newContext({
    baseURL: BASE_URL,
    locale: "ar-AE",
    javaScriptEnabled: false,
    storageState: FIRST_VISIT,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  await page.goto("/", { waitUntil: "load" });
  const present = (await page.locator(SPLASH).count()) > 0;
  record("S27", "filmstrip: splash present to film", present);
  if (present) {
    fs.mkdirSync(SHOTS, { recursive: true });
    const freeze = (ms: number) =>
      page.evaluate((at) => {
        for (const animation of document.getAnimations()) {
          if (!(animation.timeline instanceof DocumentTimeline)) continue;
          animation.pause();
          animation.currentTime = at;
        }
      }, ms);
    for (const ms of [300, 900, 1500, 2700]) {
      await freeze(ms);
      await page.screenshot({ path: path.join(SHOTS, `${LABEL}-film-show-${ms}.png`) });
    }
    // Start the exit as Splash.tsx does: aim the logo at the header logo first.
    await page.evaluate(() => {
      const root = document.querySelector<HTMLElement>("[data-splash]")!;
      const logo = root.children[1] as HTMLElement;
      const a = logo.getBoundingClientRect();
      const b = document.querySelector("header [data-site-logo]")!.getBoundingClientRect();
      root.style.setProperty("--dx", `${b.left + b.width / 2 - (a.left + a.width / 2)}px`);
      root.style.setProperty("--dy", `${b.top + b.height / 2 - (a.top + a.height / 2)}px`);
      root.style.setProperty("--s", String(Math.max(0.15, b.width / a.width)));
      root.setAttribute("data-splash", "exit");
    });
    for (const ms of [100, 300, 500, 700]) {
      await freeze(ms);
      await page.screenshot({ path: path.join(SHOTS, `${LABEL}-film-exit-${ms}.png`) });
    }
  }
  await context.close();
  if (reached(8)) expect(present).toBe(true);
});

test("S27 a slow first load still shows the whole splash, then flies it to the header", { tag: "@cp8" }, async ({ page, context }) => {
  await watchSplash(context);
  // A first visit downloads the app's code; slow it down so the page is interactive late.
  await page.route("**/_next/static/chunks/**", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2500));
    await route.continue();
  });
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.locator(SPLASH)).toHaveCount(0, { timeout: 12_000 });
  const state = await splashState(page);
  const paint = await page.evaluate(() => performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? -1);
  const shownFor = Math.round((state.exitAt > 0 ? state.exitAt : state.goneAt) - paint);
  record("S27", "slow first load: splash shown / flew to the header / shown for (ms after first paint)", `${state.seen} / ${state.exitAt > 0} / ${shownFor}`);
  expect(state.seen).toBe(1);
  expect(state.exitAt).toBeGreaterThan(0);
  expect(shownFor).toBeGreaterThanOrEqual(2900);
});
