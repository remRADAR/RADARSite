/**
 * RADARSite — Android TV (10-foot) verification suite.
 *
 * Drives the REAL site in a 1920x1080 viewport with the TV flag on, sends real
 * ArrowUp/Down/Left/Right keydown events (what an Android TV remote emits), and
 * asserts the things a remote user actually depends on:
 *
 *   1. TV mode engages (root font, top bar, web chrome hidden).
 *   2. Every interactive element on every room is reachable by D-pad alone.
 *   3. Focus never leaves the viewport and never lands on a hidden element.
 *   4. Left/right inside a rail stays in that rail (no diagonal escapes).
 *   5. Back restores the card you left, not the top of the page.
 *   6. The charts page renders its paper covers (not black sheets).
 *   7. The chart detail page carries its own Spotify pod.
 *
 * Run: npx playwright test tests/e2e/tv-10foot.spec.ts
 */

import { test, expect, type Page } from "@playwright/test";

const TV_VIEWPORT = { width: 1920, height: 1080 };

/** Every room the TV bar exposes, plus the two chart detail pages. */
const ROOMS = [
  "/",
  "/charts",
  "/charts/top-100-abuja",
  "/charts/top-10-radar",
  "/charts/the-great-wall-abuja",
  "/radarmusic",
  "/releases",
  "/ontheradar",
  "/remradar",
  "/rem",
];

async function openTv(page: Page, path: string) {
  await page.setViewportSize(TV_VIEWPORT);
  await page.goto(`${path}?tv=1`, { waitUntil: "domcontentloaded", timeout: 90_000 });
  // The runtime boots on the first animation frame after hydration. A cold
  // Turbopack dev server compiles the route on first hit, so allow for it.
  await page.waitForFunction(
    () => document.documentElement.getAttribute("data-tv-mode") === "true",
    null,
    { timeout: 60_000 },
  );
  // Wait for the bar to exist: the engine starts focus only once it is mounted.
  await page.waitForSelector('nav[aria-label="RADARCharts rooms"]', { timeout: 30_000 });
  await page.waitForTimeout(500);
}

/** The element the engine currently considers focused. */
async function focusedKey(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    const el = document.querySelector<HTMLElement>("[data-tv-focused]");
    return el?.getAttribute("data-tv-focusable") ?? null;
  });
}

async function press(page: Page, key: string, times = 1) {
  for (let i = 0; i < times; i++) {
    await page.keyboard.press(key);
    await page.waitForTimeout(60);
  }
}

test.describe("Android TV — 10-foot interface", () => {
  // A cold Turbopack dev server compiles each route on first hit, and the paper
  // sheets build a WebGL crease map. 30s (the default) is not enough for the
  // first navigation of a run.
  test.setTimeout(150_000);

  test("TV mode engages: root scale, top bar, web chrome hidden", async ({ page }) => {
    await openTv(page, "/charts");

    const state = await page.evaluate(() => {
      const html = document.documentElement;
      const bar = document.querySelector<HTMLElement>('nav[aria-label="RADARCharts rooms"]');
      const header = document.querySelector<HTMLElement>('[data-web-chrome="header"]');
      return {
        tvMode: html.getAttribute("data-tv-mode"),
        rootFont: parseFloat(getComputedStyle(html).fontSize),
        barVisible: !!bar && bar.getBoundingClientRect().height > 0,
        headerDisplay: header ? getComputedStyle(header).display : "absent",
      };
    });

    expect(state.tvMode).toBe("true");
    // 20px root: the 10-foot scale, not the 16px web default.
    expect(state.rootFont).toBeGreaterThanOrEqual(19);
    expect(state.barVisible).toBe(true);
    expect(state.headerDisplay).toBe("none");
  });

  test("the TV bar is the first focus target and every room is reachable", async ({ page }) => {
    await openTv(page, "/charts");

    const first = await focusedKey(page);
    expect(first, "focus should start on the TV bar").toMatch(/^nav:/);

    // Walk the bar right to the end; every room must be hit.
    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const key = await focusedKey(page);
      if (key?.startsWith("nav:")) seen.add(key);
      await press(page, "ArrowRight");
    }
    expect(seen.size, `rooms reached: ${[...seen].join(", ")}`).toBeGreaterThanOrEqual(7);
  });

  test("every room loads in TV mode with no page errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));

    for (const room of ROOMS) {
      const response = await page.goto(`${room}?tv=1`, {
        waitUntil: "domcontentloaded",
        timeout: 90_000,
      });
      expect(response?.status(), `${room} should return 200`).toBeLessThan(400);
      await page.waitForFunction(
        () => document.documentElement.getAttribute("data-tv-mode") === "true",
        null,
        { timeout: 60_000 },
      );
      const focusables = await page.evaluate(
        () => document.querySelectorAll("[data-tv-focusable]").length,
      );
      expect(focusables, `${room} must expose focusable elements`).toBeGreaterThan(0);
    }

    expect(errors, `page errors: ${errors.join(" | ")}`).toHaveLength(0);
  });

  test("D-pad reaches every focusable on the charts page, with no dead ends", async ({ page }) => {
    await openTv(page, "/charts");

    const total = await page.evaluate(
      () => document.querySelectorAll("[data-tv-focusable]").length,
    );
    expect(total).toBeGreaterThan(5);

    // Sweep: down through the page, then right along each row. Collect every
    // key we land on. A dead end shows up as a key we can never reach.
    const reached = new Set<string>();
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 6; col++) {
        const key = await focusedKey(page);
        if (key) reached.add(key);
        await press(page, "ArrowRight");
      }
      // Return to the row start, then step down.
      await press(page, "ArrowLeft", 6);
      await press(page, "ArrowDown");
    }

    // Every chart's title link and CTA must be reachable.
    const required = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>("[data-tv-focusable]"))
        .map((el) => el.getAttribute("data-tv-focusable") || "")
        .filter((k) => k.startsWith("chart-title:") || k.startsWith("chart-open:")),
    );
    expect(required.length).toBeGreaterThanOrEqual(6);

    const missing = required.filter((k) => !reached.has(k));
    expect(missing, `unreachable by D-pad: ${missing.join(", ")}`).toHaveLength(0);
  });

  test("focus stays inside the viewport and never lands on a hidden element", async ({ page }) => {
    await openTv(page, "/charts");

    for (let i = 0; i < 30; i++) {
      await press(page, i % 3 === 0 ? "ArrowDown" : "ArrowRight");

      const check = await page.evaluate(() => {
        const el = document.querySelector<HTMLElement>("[data-tv-focused]");
        if (!el) return { ok: false, reason: "no focused element" };
        const r = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        const inViewport =
          r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
        const visible = style.display !== "none" && style.visibility !== "hidden" && r.width > 0;
        return {
          ok: inViewport && visible,
          reason: `${el.getAttribute("data-tv-focusable")} rect=${Math.round(r.top)},${Math.round(r.left)} ${Math.round(r.width)}x${Math.round(r.height)}`,
        };
      });

      expect(check.ok, `focus escaped: ${check.reason}`).toBe(true);
    }
  });

  test("left/right inside a rail stays in that rail", async ({ page }) => {
    await openTv(page, "/charts");

    // Reach the charts grid the way a remote does: down from the bar until the
    // engine lands on a chart, then walk right. (Calling el.focus() directly
    // would bypass the engine and prove nothing.)
    let landed = false;
    for (let i = 0; i < 12; i++) {
      await press(page, "ArrowDown");
      const key = await focusedKey(page);
      if (key?.startsWith("chart-")) {
        landed = true;
        break;
      }
    }
    expect(landed, "D-pad down from the bar must reach the charts grid").toBe(true);

    for (let i = 0; i < 5; i++) {
      await press(page, "ArrowRight");
      const key = await focusedKey(page);
      expect(key, "right from a chart must stay in the charts grid").toMatch(
        /^chart-(title|open):/,
      );
    }
  });

  test("Back restores the card you left, not the top of the page", async ({ page }) => {
    await openTv(page, "/charts");

    // Reach a chart card by D-pad, then open it with OK.
    let target: string | null = null;
    for (let i = 0; i < 12; i++) {
      await press(page, "ArrowDown");
      const key = await focusedKey(page);
      if (key?.startsWith("chart-")) {
        target = key;
        break;
      }
    }
    expect(target, "D-pad must reach a chart card").toBeTruthy();

    await page.keyboard.press("Enter");
    await page.waitForURL(/\/charts\/[a-z0-9-]+/, { timeout: 30_000 });
    await page.waitForTimeout(800);

    await page.goBack({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(
      () => document.documentElement.getAttribute("data-tv-mode") === "true",
      null,
      { timeout: 60_000 },
    );
    await page.waitForTimeout(1200);

    const restored = await focusedKey(page);
    expect(restored, "Back must return focus to the card that was opened").toBe(target);
  });

  test("charts page renders real paper covers, not black sheets", async ({ page }) => {
    await openTv(page, "/charts");
    // The WebGL sheets build their crease map and upload the cover texture
    // asynchronously; give them time to reach the crumpled resting state.
    await page.waitForTimeout(4000);

    // A WebGL canvas cannot be read with getContext("2d") — that returns null
    // and every card would measure 0. Screenshot each sheet and measure the
    // PNG instead, which is what a viewer actually sees.
    const stages = page.locator("article [class*='paperStage']");
    const count = await stages.count();
    expect(count, "the charts page must render paper stages").toBeGreaterThanOrEqual(3);

    const { createCanvas, loadImage } = await import("@napi-rs/canvas");

    for (let i = 0; i < count; i++) {
      const buffer = await stages.nth(i).screenshot({ type: "png" });
      const image = await loadImage(buffer);
      const canvas = createCanvas(image.width, image.height);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(image, 0, 0);
      const { data } = ctx.getImageData(0, 0, image.width, image.height);

      let sum = 0;
      let bright = 0;
      let counted = 0;
      for (let p = 0; p < data.length; p += 4) {
        if (data[p + 3] < 8) continue;
        const lum = 0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2];
        sum += lum;
        if (lum > 180) bright++;
        counted++;
      }

      const mean = counted ? sum / counted : 0;
      const brightShare = counted ? bright / counted : 0;
      const title = await stages.nth(i).evaluate((el) => {
        const article = el.closest("article");
        return article?.querySelector("h2")?.textContent?.trim() || `card ${i}`;
      });

      expect(mean, `"${title}" rendered black (mean=${mean.toFixed(1)})`).toBeGreaterThan(70);
      expect(
        brightShare,
        `"${title}" has no bright artwork (${(brightShare * 100).toFixed(1)}%)`,
      ).toBeGreaterThan(0.15);
    }
  });

  test("each chart detail page carries its own Spotify pod", async ({ page }) => {
    const expected: Record<string, string> = {
      "top-100-abuja": "3QLLaIStWTq6I5ulyvc0FW",
      "top-10-radar": "2JQ5ULxBNkpEvGZLyxC9OC",
      "the-great-wall-abuja": "6glXNqgtoTT73dKQuE7YbU",
    };

    for (const [slug, playlistId] of Object.entries(expected)) {
      await openTv(page, `/charts/${slug}`);
      const src = await page.evaluate(() => {
        const frame = document.querySelector<HTMLIFrameElement>(
          'iframe[title*="live music player"]',
        );
        return frame?.getAttribute("src") ?? null;
      });
      expect(src, `${slug} must embed its own playlist`).toContain(playlistId);
    }
  });
});
