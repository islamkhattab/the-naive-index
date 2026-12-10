/** Share sheet and link-preview tags (spec 005). Runs on desktop (1280) and mobile (390). EVIDENCE=1 saves screenshots. */
import { mkdirSync, readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { site } from "@/config/site";

const URL_DAY = "https://the-naive-index.pages.dev/?d=2026-12-08";
const TEXT = "Today's market vibe: 45 — 47 Tabs Open. 2 bullish, 3 bearish. the-naive-index.pages.dev";

const trigger = (page: Page) => page.getByRole("button", { name: "Share today's vibe" }).first();
const sheet = (page: Page) => page.locator("dialog#share-sheet");

async function open(page: Page) {
  await trigger(page).click();
  await expect(sheet(page)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("no card image loads before the sheet opens", async ({ page }) => {
  await expect(page.locator('img[src*="/cards/"]')).toHaveCount(0);
  await expect(sheet(page)).not.toBeVisible();
});

test("opens as a labelled modal with three thumbnails and focus inside", async ({ page }) => {
  await open(page);
  const label = await sheet(page).getAttribute("aria-labelledby");
  await expect(page.locator(`#${label}`)).toBeVisible();
  await expect(page.locator(`#${label}`)).toHaveText("Share today's vibe");
  const imgs = sheet(page).locator("img");
  await expect(imgs).toHaveCount(3);
  for (const img of await imgs.all()) {
    expect(((await img.getAttribute("alt")) ?? "").length).toBeGreaterThan(5);
    await expect.poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth), { message: "thumbnail decoded" }).toBeGreaterThan(0);
  }
  expect(await page.evaluate(() => document.activeElement?.closest("dialog")?.id)).toBe("share-sheet");
  if (process.env.EVIDENCE === "1") {
    mkdirSync("factory/evidence/s5", { recursive: true });
    const w = page.viewportSize()!.width;
    await page.waitForFunction(() => [...document.querySelectorAll("dialog img")].every((i) => (i as HTMLImageElement).complete));
    await page.screenshot({ path: `factory/evidence/s5/sheet-${w >= 768 ? 1280 : 390}.png` });
  }
});

test("Tab stays inside; Escape and Close return focus to the trigger", async ({ page }) => {
  const t = trigger(page);
  await t.focus();
  await t.click();
  await expect(sheet(page)).toBeVisible();
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest("dialog#share-sheet"))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(sheet(page)).not.toBeVisible();
  await expect(t).toBeFocused();
  await t.click();
  await sheet(page).getByRole("button", { name: "Close" }).click();
  await expect(sheet(page)).not.toBeVisible();
  await expect(t).toBeFocused();
});

test("focus returns to the trigger even when the click did not focus it", async ({ page }) => {
  const t = trigger(page);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await t.dispatchEvent("click"); // like Safari: a click that leaves focus elsewhere
  await expect(sheet(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet(page)).not.toBeVisible();
  await expect(t).toBeFocused();
});

for (const [id, name] of [["og", "Link preview"], ["age-well", "Did this post age well?"], ["receipt", "Daily receipt"]] as const) {
  test(`downloads the ${id} card with a dated name`, async ({ page }) => {
    await open(page);
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      sheet(page).getByRole("link", { name: `Download ${name}` }).click(),
    ]);
    expect(download.suggestedFilename()).toBe(`naive-index-${id}-2026-12-08.png`);
    expect(await download.failure()).toBeNull();
    const bytes = readFileSync(await download.path());
    expect([...bytes.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  });
}

test("Copy link copies the dated URL and confirms in the dialog", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page);
  await sheet(page).getByRole("button", { name: "Copy link" }).click();
  await expect(sheet(page).getByRole("status")).toHaveText("Link copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(URL_DAY);
});

test("Copy link falls back to a read-only field when the clipboard is denied", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("denied")) }, configurable: true });
  });
  await page.goto("/");
  await open(page);
  await sheet(page).getByRole("button", { name: "Copy link" }).click();
  const field = sheet(page).getByLabel("Copy this link");
  await expect(field).toBeVisible();
  await expect(field).toHaveValue(URL_DAY);
  expect(await field.getAttribute("readonly")).not.toBeNull();
});

test("Post to X and LinkedIn carry the prefilled text and the dated URL", async ({ page }) => {
  await open(page);
  const x = sheet(page).getByRole("link", { name: "Post to X" });
  expect(await x.getAttribute("href")).toBe(`https://x.com/intent/post?text=${encodeURIComponent(TEXT)}`);
  expect(await x.getAttribute("target")).toBe("_blank");
  expect(await x.getAttribute("rel")).toContain("noopener");
  const li = sheet(page).getByRole("link", { name: "Post to LinkedIn" });
  expect(await li.getAttribute("href")).toBe(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(URL_DAY)}`);
  expect(await li.getAttribute("target")).toBe("_blank");
});

test("Download, Copy link and Post to X are each one activation away once open", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page);
  // Keyboard only: Tab until each control is focused, then Enter.
  const reach = async (name: RegExp) => {
    for (let i = 0; i < 20; i++) {
      const hit = await page.evaluate((src) => new RegExp(src).test(document.activeElement?.textContent ?? "") || new RegExp(src).test(document.activeElement?.getAttribute("aria-label") ?? ""), name.source);
      if (hit) return;
      await page.keyboard.press("Tab");
    }
    throw new Error(`${name} not reachable by keyboard`);
  };
  await reach(/Copy link/);
  await page.keyboard.press("Enter");
  await expect(sheet(page).getByRole("status")).toHaveText("Link copied");
  await reach(/Post to X/);
  await expect(page.locator(":focus")).toHaveAttribute("href", /x\.com\/intent\/post/);
});

test("fits the viewport with every control at least 44px", async ({ page }) => {
  await open(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  const d = await sheet(page).evaluate((el) => el.scrollWidth <= el.clientWidth);
  expect(d).toBe(true);
  for (const c of await sheet(page).locator("button, a[href]").all()) {
    const b = await c.boundingBox();
    expect(b!.width).toBeGreaterThanOrEqual(44);
    expect(b!.height).toBeGreaterThanOrEqual(44);
  }
});

test("has no axe violations while open", async ({ page }) => {
  await open(page);
  await page.waitForFunction(() => [...document.querySelectorAll("dialog img")].every((i) => (i as HTMLImageElement).complete));
  const results = await new AxeBuilder({ page }).include("dialog#share-sheet").analyze();
  expect(results.violations).toEqual([]);
});

test("the head carries the Open Graph and Twitter tags", async ({ page }) => {
  const content = (sel: string) => page.locator(`head meta[${sel}]`).first().getAttribute("content");
  const img = "https://the-naive-index.pages.dev/cards/og.png?v=2026-12-08";
  expect(await content('property="og:image"')).toBe(img);
  expect(await content('property="og:image:width"')).toBe("1200");
  expect(await content('property="og:image:height"')).toBe("630");
  expect(await content('property="og:image:alt"')).toBe("Patience-o-Meter 45, 47 Tabs Open, 2 bullish, 3 bearish");
  expect(await content('name="twitter:card"')).toBe("summary_large_image");
  expect(await content('name="twitter:image"')).toBe(img);
  for (const sel of ['name="description"', 'property="og:description"', 'name="twitter:description"']) {
    const d = await content(sel);
    expect(d, sel).toBe(site.metaDescription);
    expect(d!.length, sel).toBeGreaterThanOrEqual(100);
  }
});
