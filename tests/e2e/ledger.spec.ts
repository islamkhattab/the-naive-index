/** Signal ledger checks (stream s6, spec 006). Desktop (1280) and mobile (390) against the static export. */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { site } from "@/config/site";

const ledger = site.ledger;
const WEIGHT_ORDER = [
  "fedPath", "cpi", "spy", "yield10", "breakeven10", "realYield", "brent", "aiTrade", "hySpread", "jobs", "fomc", "cpiDate",
];

// ---------- helpers ----------

async function gotoBoard(page: Page) {
  await page.goto("/");
  await expect(page.locator("#evidence article")).toHaveCount(12);
  // The toggle is disabled until React is live.
  await expect(page.getByTestId("order-weight")).toBeEnabled();
}
const isMobile = (info: TestInfo) => info.project.name === "mobile";

/** Card ids in DOM order; `visibleOnly` skips the ones hidden on mobile. */
async function cardOrder(page: Page, visibleOnly = false): Promise<string[]> {
  const sel = visibleOnly ? "#evidence-groups article:visible" : "#evidence-groups article";
  return page.locator(sel).evaluateAll((els) => els.map((e) => e.id.replace(/^card-/, "")));
}

// ---------- US1: order toggle ----------

test.describe("US1 evidence order", () => {
  test.beforeEach(async ({ page }) => gotoBoard(page));

  test("default is By weight, heaviest first, no group headings (US1-1, SC-001)", async ({ page }, info) => {
    await expect(page.getByTestId("order-weight")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("order-trend")).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("#evidence-groups")).toHaveAttribute("data-order", "weight");
    await expect(page.locator("#evidence-groups h3")).toHaveCount(0);
    expect(await cardOrder(page)).toEqual(WEIGHT_ORDER);
    const firstThree = isMobile(info) ? (await cardOrder(page, true)).slice(0, 3) : WEIGHT_ORDER.slice(0, 3);
    expect(firstThree).toEqual(["fedPath", "cpi", "spy"]);
  });

  test("By trend by click, Enter and Space restores the spec 003 grouping (US1-2)", async ({ page }) => {
    const weight = page.getByTestId("order-weight");
    const trend = page.getByTestId("order-trend");
    await trend.click();
    await expect(trend).toHaveAttribute("aria-pressed", "true");
    await expect(weight).toHaveAttribute("aria-pressed", "false");
    expect(await page.locator("#evidence-groups h3").allTextContents()).toEqual([
      "Bullish · 2", "Improving · 3", "Pending · 4", "Bearish · 3",
    ]);
    expect(await cardOrder(page)).toEqual([
      "breakeven10", "spy", "brent", "hySpread", "jobs", "fedPath", "cpi", "fomc", "cpiDate", "yield10", "realYield", "aiTrade",
    ]);
    await weight.focus();
    await page.keyboard.press("Enter");
    await expect(weight).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#evidence-groups h3")).toHaveCount(0);
    await trend.focus();
    await page.keyboard.press("Space");
    await expect(trend).toHaveAttribute("aria-pressed", "true");
    await expect(weight).toHaveAttribute("aria-pressed", "false");
  });

  test("a flipped card stays flipped, focus stays on the toggle (US1-3)", async ({ page }) => {
    const flip = (id: string) => page.locator(`#card-${id} button[aria-expanded]`);
    await flip("cpi").click();
    await expect(flip("cpi")).toHaveAttribute("aria-expanded", "true");
    const trend = page.getByTestId("order-trend");
    await trend.focus();
    await page.keyboard.press("Enter");
    await expect(trend).toBeFocused();
    await expect(flip("cpi")).toHaveAttribute("aria-expanded", "true");
    for (const id of WEIGHT_ORDER.filter((x) => x !== "cpi")) await expect(flip(id)).toHaveAttribute("aria-expanded", "false");
    const weight = page.getByTestId("order-weight");
    await weight.focus();
    await page.keyboard.press("Enter");
    await expect(weight).toBeFocused();
    await expect(flip("cpi")).toHaveAttribute("aria-expanded", "true");
  });

  test("390px: four heaviest first, Show all, trend keeps the expanded state (US1-4)", async ({ page }, info) => {
    test.skip(!isMobile(info), "mobile only");
    expect(await cardOrder(page, true)).toEqual(["fedPath", "cpi", "spy", "yield10"]);
    await page.getByTestId("show-all").click();
    await expect(page.locator("#evidence-groups article:visible")).toHaveCount(12);
    await expect(page.locator("#card-breakeven10")).toBeFocused();
    await page.getByTestId("order-trend").click();
    await expect(page.locator("#evidence-groups article:visible")).toHaveCount(12);
    await expect(page.locator("#evidence-groups h3")).toHaveCount(4);
    await page.getByTestId("order-weight").click();
    await page.getByTestId("show-all").click();
    expect(await cardOrder(page, true)).toEqual(["fedPath", "cpi", "spy", "yield10"]);
    await page.getByTestId("order-trend").click();
    expect(await cardOrder(page, true)).toEqual(["breakeven10", "spy", "brent", "hySpread"]);
    await expect(page.locator("#evidence-groups h3:visible")).toHaveCount(4);
  });

  test("real buttons, aria-pressed, 44px, keyboard focus ring, words, axe (US1-5)", async ({ page }) => {
    const group = page.getByTestId("order-toggle");
    await expect(group).toHaveAttribute("role", "group");
    await expect(group).toHaveAttribute("aria-label", ledger.orderLabel);
    const weight = page.getByRole("button", { name: ledger.byWeight, exact: true });
    const trend = page.getByRole("button", { name: ledger.byTrend, exact: true });
    for (const b of [weight, trend]) {
      const box = (await b.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      await expect(b).toHaveAttribute("aria-pressed", /true|false/);
    }
    await weight.focus();
    await page.keyboard.press("Tab");
    await expect(trend).toBeFocused();
    const outline = await trend.evaluate((el) => parseFloat(getComputedStyle(el).outlineWidth));
    expect(outline).toBeGreaterThanOrEqual(3);
    for (const mode of ["weight", "trend"]) {
      await page.getByTestId(`order-${mode}`).click();
      const res = await new AxeBuilder({ page }).include("#evidence").analyze();
      expect(res.violations, mode).toEqual([]);
    }
  });

  test("the toggle follows the stamp legend and precedes the grid", async ({ page }) => {
    const ok = await page.evaluate(() => {
      const l = document.querySelector("[data-testid=stamp-legend]")!;
      const t = document.querySelector("[data-testid=order-toggle]")!;
      const g = document.getElementById("evidence-groups")!;
      return !!(l.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING) && !!(t.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    expect(ok).toBe(true);
  });
});

test.describe("US1 without JavaScript", () => {
  test("weight order is served and both buttons are disabled", async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ baseURL, javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto("/");
    await expect(page.getByTestId("order-weight")).toBeDisabled();
    await expect(page.getByTestId("order-trend")).toBeDisabled();
    await expect(page.getByTestId("order-weight")).toHaveAttribute("aria-pressed", "true");
    expect(await cardOrder(page)).toEqual(WEIGHT_ORDER);
    await ctx.close();
  });
});

