/** I0 walking-skeleton checks (hub-owned). Runs on desktop (1280) and mobile (390). */
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("renders the Dec 8 board from the fixture", async ({ page }) => {
  await expect(page.getByRole("heading", { level: 1, name: "The Naive Index" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Patience-o-Meter™: 45 of 100, 47 Tabs Open" })).toBeVisible();
  await expect(page.getByText("Leaning bull-moderate, not confirmed")).toBeVisible();
  await expect(page.locator("#evidence article")).toHaveCount(12);
});

test("shows the disclaimer and the FRED notice", async ({ page }) => {
  await expect(page.getByText("Entertainment and personal journaling. Not financial advice. Data may be delayed.")).toBeVisible();
  await expect(page.getByRole("link", { name: /uses the FRED® API but is not endorsed/ })).toBeVisible();
});

test("every receipt links its source", async ({ page }) => {
  const links = page.locator("#evidence article a[href^='https://']");
  await expect(links).toHaveCount(12);
});

test("nothing scrolls horizontally", async ({ page }) => {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("has no WCAG A/AA violations", async ({ page }) => {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
});
