/** Signal ledger checks (stream s6, spec 006). Desktop (1280) and mobile (390) against the static export. */
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Checklist } from "@/components/Checklist";
import { fill } from "@/components/evidence-model";
import { scoring } from "@/config/scoring";
import raw from "@/data/latest.json";
import { Latest, type BoardSignal } from "@/lib/schema";
import { site } from "@/config/site";

const fixture = Latest.parse(raw);
const ledger = site.ledger;
const WEIGHT_ORDER = [
  "fedPath", "cpi", "realYield", "spy", "breakeven10", "brent", "aiTrade", "hySpread", "yield10", "jobs", "fomc", "cpiDate",
];
const CHECKLIST_ORDER = WEIGHT_ORDER.filter((id) => id !== "fomc" && id !== "cpiDate");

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

/** Every visible heading in the grid has at least one visible card in its group. */
async function expectNoEmptyHeading(page: Page) {
  const ok = await page.locator("#evidence-groups").evaluate((grid) => {
    const vis = (el: Element) => (el as HTMLElement).getClientRects().length > 0;
    const kids = Array.from(grid.children);
    return kids.every((k, i) => {
      if (k.tagName !== "H3" || !vis(k)) return true;
      for (let j = i + 1; j < kids.length && kids[j].tagName !== "H3"; j++) if (vis(kids[j])) return true;
      return false;
    });
  });
  expect(ok).toBe(true);
}

const noHorizontalScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

function builtCss(): string {
  const files: string[] = [];
  const walk = (d: string) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith(".css")) files.push(p);
    }
  };
  walk(join(process.cwd(), "out/_next/static"));
  return files.map((f) => readFileSync(f, "utf8")).join("\n");
}

/** Render a React element to static markup with the built stylesheet (same pattern as spec 003). */
async function renderVariant(page: Page, element: ReactElement, width = 360) {
  const html = renderToStaticMarkup(element);
  await page.setContent(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>variant</title><style>${builtCss()}</style></head><body><main style="width:${width}px;padding:16px">${html}</main></body></html>`,
  );
}

function boardWith(id: string, patch: Partial<BoardSignal>) {
  return { ...fixture, signals: fixture.signals.map((s) => (s.id === id ? ({ ...s, ...patch } as BoardSignal) : s)) };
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
    expect(firstThree).toEqual(["fedPath", "cpi", "realYield"]);
  });

  test("By trend by click, Enter and Space restores the spec 003 grouping (US1-2)", async ({ page }) => {
    const weight = page.getByTestId("order-weight");
    const trend = page.getByTestId("order-trend");
    await trend.click();
    await expect(trend).toHaveAttribute("aria-pressed", "true");
    await expect(weight).toHaveAttribute("aria-pressed", "false");
    expect(await page.locator("#evidence-groups h3").allTextContents()).toEqual([
      "Bullish · 2", "Improving · 3", "Pending · 4", "Bearish · 2", "Neutral · 1",
    ]);
    expect(await cardOrder(page)).toEqual([
      "breakeven10", "spy", "brent", "hySpread", "jobs", "fedPath", "cpi", "fomc", "cpiDate", "realYield", "aiTrade", "yield10",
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
    expect(await cardOrder(page, true)).toEqual(["fedPath", "cpi", "realYield", "spy"]);
    await page.getByTestId("show-all").click();
    await expect(page.locator("#evidence-groups article:visible")).toHaveCount(12);
    await expect(page.locator("#card-breakeven10")).toBeFocused();
    await page.getByTestId("order-trend").click();
    await expect(page.locator("#evidence-groups article:visible")).toHaveCount(12);
    await expect(page.locator("#evidence-groups h3")).toHaveCount(5);
    await page.getByTestId("order-weight").click();
    await page.getByTestId("show-all").click();
    expect(await cardOrder(page, true)).toEqual(["fedPath", "cpi", "realYield", "spy"]);
    await page.getByTestId("order-trend").click();
    // Collapsed in trend mode shows the first four cards in display order (s10), not the four heaviest.
    expect(await cardOrder(page, true)).toEqual((await cardOrder(page)).slice(0, 4));
  });

  test("390px trend, collapsed: no empty group, four cards, Show all focuses the 5th (s10)", async ({ page }, info) => {
    test.skip(!isMobile(info), "mobile only");
    await page.getByTestId("order-trend").click();
    await expect(page.getByTestId("show-all")).toHaveAttribute("aria-expanded", "false");
    const mobileInitial = site.evidence.mobileInitial;
    await expect(page.locator("#evidence-groups article:visible")).toHaveCount(mobileInitial);
    // Every visible heading has a visible card after it, before the next heading.
    const ok = await page.locator("#evidence-groups").evaluate((grid) => {
      const vis = (el: Element) => (el as HTMLElement).getClientRects().length > 0;
      const kids = Array.from(grid.children);
      return kids.every((k, i) => {
        if (k.tagName !== "H3" || !vis(k)) return true;
        const next = kids[i + 1];
        return !!next && next.tagName !== "H3" && vis(next);
      });
    });
    expect(ok).toBe(true);
    expect(await page.locator("#evidence-groups h3:visible").count()).toBeGreaterThan(0);
    const order = await cardOrder(page);
    await page.getByTestId("show-all").click();
    await expect(page.locator("#evidence-groups article:visible")).toHaveCount(12);
    await expect(page.locator("#evidence-groups h3:visible")).toHaveCount(5);
    await expect(page.locator(`#card-${order[mobileInitial]}`)).toBeFocused();
    expect(await noHorizontalScroll(page)).toBe(true);
  });

  test("390px: a flipped card stays visible after switching to trend, collapsed (CR1)", async ({ page }, info) => {
    test.skip(!isMobile(info), "mobile only");
    const flip = page.locator("#card-cpi button[aria-expanded]");
    await flip.click();
    await expect(flip).toHaveAttribute("aria-expanded", "true");
    await page.getByTestId("order-trend").click();
    await expect(page.getByTestId("show-all")).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("#card-cpi")).toBeVisible();
    await expect(flip).toHaveAttribute("aria-expanded", "true");
    await expectNoEmptyHeading(page);
  });

  test("390px: realYield, flipped in weight mode and past position 4 in trend order, stays visible (CR1)", async ({ page }, info) => {
    test.skip(!isMobile(info), "mobile only");
    const flip = page.locator("#card-realYield button[aria-expanded]");
    await flip.click();
    await page.getByTestId("order-trend").click();
    expect((await cardOrder(page)).indexOf("realYield")).toBeGreaterThanOrEqual(site.evidence.mobileInitial);
    await expect(page.locator("#card-realYield")).toBeVisible();
    await expect(flip).toHaveAttribute("aria-expanded", "true");
    await expectNoEmptyHeading(page);
    // Unflipping hides it again (nothing else is flipped).
    await flip.click();
    await expect(page.locator("#card-realYield")).toBeHidden();
    await expect(page.locator("#evidence-groups article:visible")).toHaveCount(site.evidence.mobileInitial);
  });

  test("the choice is not stored: reload returns to By weight (TA2)", async ({ page }) => {
    await page.getByTestId("order-trend").click();
    await expect(page.getByTestId("order-trend")).toHaveAttribute("aria-pressed", "true");
    await page.reload();
    await expect(page.getByTestId("order-weight")).toBeEnabled();
    await expect(page.getByTestId("order-weight")).toHaveAttribute("aria-pressed", "true");
    expect(await page.evaluate(() => localStorage.length)).toBe(0);
    expect(await page.evaluate(() => document.cookie)).toBe("");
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


// ---------- US2: the checklist ----------

test.describe("US2 checklist", () => {
  test.beforeEach(async ({ page }) => gotoBoard(page));

  test("ten rows in weight order with the five cells and receipts (US2-1)", async ({ page }) => {
    const rows = page.getByTestId("checklist-row");
    await expect(rows).toHaveCount(10);
    expect(await rows.evaluateAll((els) => els.map((e) => e.getAttribute("data-id")))).toEqual(CHECKLIST_ORDER);
    for (const id of CHECKLIST_ORDER) {
      const row = page.locator(`[data-testid=checklist-row][data-id=${id}]`);
      const s = fixture.signals.find((x) => x.id === id)!;
      for (const cell of ["label", "summary", "weight", "score", "value", "stamp"]) await expect(row.locator(`[data-cell=${cell}]`)).toHaveCount(1);
      await expect(row.locator("[data-stamp]")).toHaveText(site.evidence.statusWord[s.status]);
      await expect(row.locator("[data-cell=value]")).toContainText(s.display);
      const link = row.locator("[data-cell=value] a");
      await expect(link).toHaveAttribute("href", s.source.url!);
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link).toHaveAttribute("rel", /noopener/);
      await expect(link).toContainText(s.source.name);
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    await expect(page.locator("[data-testid=checklist-row][data-id=jobs] [data-cell=weight]")).toHaveText(`${ledger.columns.weight}: ${ledger.contextOnly}`);
    // v2: the 10-yr is context only, like jobs
    await expect(page.locator("[data-testid=checklist-row][data-id=yield10] [data-cell=weight]")).toHaveText(`${ledger.columns.weight}: ${ledger.contextOnly}`);
    await expect(page.locator("[data-testid=checklist-row][data-id=yield10] [data-cell=score] [aria-hidden=true]")).toHaveText(ledger.scoreNone);
    await expect(page.locator("[data-testid=checklist-row][data-id=cpi] [data-cell=value]")).toContainText("as of Oct 1");
  });

  test("score column and the one-line sum (s8)", async ({ page }) => {
    const MINUS = "\u2212";
    const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `${MINUS}${-n}` : "0");
    for (const id of CHECKLIST_ORDER) {
      const s = fixture.signals.find((x) => x.id === id)!;
      const cell = page.locator(`[data-testid=checklist-row][data-id=${id}] [data-cell=score]`);
      if (s.kind === "scored" && s.score !== null) await expect(cell).toHaveText(`${ledger.columns.score}: ${signed(s.score)}`);
    }
    await expect(page.locator("[data-testid=checklist-row][data-id=spy] [data-cell=score]")).toContainText("+1");
    await expect(page.locator("[data-testid=checklist-row][data-id=cpi] [data-cell=score]")).toContainText(`${MINUS}1`);
    const jobs = page.locator("[data-testid=checklist-row][data-id=jobs] [data-cell=score]");
    await expect(jobs).toContainText(ledger.scoreContextLabel);
    await expect(jobs.locator("[aria-hidden=true]")).toHaveText(ledger.scoreNone);
    await expect(jobs).toHaveText(`${ledger.columns.score}: ${ledger.scoreNone}${ledger.scoreContextLabel}`);
    const sum = page.getByTestId("checklist-sum");
    await expect(sum).toHaveText(`\u03a3 score \u00d7 weight \u00f7 \u03a3 weight = ${MINUS}0.15 \u2192 (${MINUS}0.15 + 2) \u00f7 4 \u00d7 100 = ${fixture.index}`);
  });

  test("total reads 100% and there is no never-read note (US2-2)", async ({ page }) => {
    await expect(page.getByTestId("checklist-total")).toContainText(ledger.totalLabel);
    await expect(page.getByTestId("checklist-total")).toContainText("100%");
    await expect(page.getByTestId("never-read-note")).toHaveCount(0);
  });

  test("no horizontal scroll at 1280, 390 and 320; label and stamp share a line (US2-4)", async ({ page }) => {
    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await noHorizontalScroll(page), `${width}`).toBe(true);
      for (const row of await page.getByTestId("checklist-row").all()) {
        const label = (await row.locator("[data-cell=label]").boundingBox())!;
        const stamp = (await row.locator("[data-cell=stamp]").boundingBox())!;
        const value = (await row.locator("[data-cell=value]").boundingBox())!;
        expect(Math.abs(label.y - stamp.y)).toBeLessThanOrEqual(width < 640 ? 8 : 20);
        if (width < 640) expect(value.y).toBeGreaterThan(label.y + label.height - 1);
        const score = (await row.locator("[data-cell=score]").boundingBox())!;
        const summary = (await row.locator("[data-cell=summary]").boundingBox())!;
        if (width < 640) {
          expect(Math.abs(score.y - summary.y)).toBeLessThanOrEqual(8); // score rides the second line
          expect(score.y).toBeGreaterThan(label.y + label.height - 1);
        }
      }
    }
  });

  test("sits after the evidence, directly before the outro, with an announced heading (US2-5)", async ({ page }) => {
    const order = await page.evaluate(() => {
      const ev = document.getElementById("evidence")!;
      const ck = document.getElementById("checklist")!;
      return {
        after: !!(ev.compareDocumentPosition(ck) & Node.DOCUMENT_POSITION_FOLLOWING),
        nextHasOutro: !!ck.nextElementSibling?.querySelector("#outro-title"),
      };
    });
    expect(order).toEqual({ after: true, nextHasOutro: true });
    await expect(page.getByRole("heading", { name: ledger.heading, level: 2 })).toBeVisible();
    await expect(page.getByRole("region", { name: ledger.heading })).toBeVisible();
  });

  test("axe is clean on the checklist", async ({ page }) => {
    const res = await new AxeBuilder({ page }).include("#checklist").analyze();
    expect(res.violations).toEqual([]);
  });
});

test.describe("US2 checklist variants", () => {
  test("long text wraps inside the row at 320px", async ({ page }) => {
    // Labels and summaries come from config (capped at 80); the long board value is the field that can overflow.
    const board = boardWith("fedPath", { display: "d".repeat(120) });
    await renderVariant(page, createElement(Checklist, { board }), 288);
    expect(await noHorizontalScroll(page)).toBe(true);
    for (const row of await page.getByTestId("checklist-row").all()) {
      const r = (await row.boundingBox())!;
      for (const cell of await row.locator("[data-cell]").all()) {
        const b = (await cell.boundingBox())!;
        expect(b.x + b.width).toBeLessThanOrEqual(r.x + r.width + 1);
      }
    }
  });

  test("a stale row says STALE in words and is marked", async ({ page }) => {
    await renderVariant(page, createElement(Checklist, { board: boardWith("cpi", { stale: true }) }), 600);
    const row = page.locator("[data-testid=checklist-row][data-id=cpi]");
    await expect(row).toHaveAttribute("data-stale", "true");
    await expect(row.locator("[data-cell=stale]")).toContainText(ledger.stale);
    const res = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
    expect(res.violations).toEqual([]);
  });

  test("a never-read row: not read yet, no link, a NOT READ YET stamp (not Neutral), and the note", async ({ page }) => {
    const src = fixture.signals.find((s) => s.id === "spy")!.source;
    const board = boardWith("spy", {
      asOf: null,
      status: "neutral",
      source: { ...src, url: null, readAt: null, expiresAt: null } as BoardSignal["source"],
    });
    await renderVariant(page, createElement(Checklist, { board }), 600);
    const row = page.locator("[data-testid=checklist-row][data-id=spy]");
    await expect(row).toHaveAttribute("data-unread", "true");
    await expect(row.locator("[data-cell=value]")).toContainText(site.evidence.notReadYet);
    await expect(row.locator("a")).toHaveCount(0);
    await expect(row.locator("[data-stamp=unread]")).toHaveText(site.evidence.unreadStamp);
    await expect(row.locator("[data-stamp=neutral]")).toHaveCount(0);
    await expect(page.getByTestId("never-read-note")).toContainText(ledger.neverReadNote);
  });
});

// ---------- US3: read the full math ----------

test.describe("US3 read the full math", () => {
  test.beforeEach(async ({ page }) => gotoBoard(page));

  test("four math lines in config order with the stale window filled in (US3-1)", async ({ page }) => {
    const lines = await page.locator("[data-testid=math-lines] > li").allTextContents();
    expect(lines).toEqual(ledger.mathLines.map((l) => fill(l, { days: scoring.staleTradingDays })));
  });

  for (const how of ["click", "Enter"] as const) {
    test(`${how} jumps to the heading, focuses it and clears the sticky bar (US3-2)`, async ({ page }, info) => {
      const link = page.getByTestId("read-full-math");
      await expect(link.locator("xpath=ancestor::section[@aria-labelledby='how-title']")).toHaveCount(1);
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      if (how === "click") await link.click();
      else {
        await link.focus();
        await page.keyboard.press("Enter");
      }
      await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe("math-title");
      expect(await page.evaluate(() => location.hash)).toBe("#math-title");
      const top = await page.evaluate(() => document.getElementById("math-title")!.getBoundingClientRect().top);
      const bar = await page.evaluate(() => {
        const b = document.querySelector("[data-testid=mobile-top-bar]");
        return b && getComputedStyle(b).position === "sticky" ? b.getBoundingClientRect().bottom : 0;
      });
      if (isMobile(info)) expect(bar).toBeGreaterThan(0); // the real sticky bar was measured
      expect(top).toBeGreaterThanOrEqual(bar);
      expect(top).toBeLessThan(await page.evaluate(() => innerHeight));
    });
  }

  test("reduced motion: the jump is instant (US3-3)", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe("auto");
    const y = await page.evaluate(() => {
      document.querySelector<HTMLElement>("[data-testid=read-full-math]")!.click();
      return window.scrollY;
    });
    expect(y).toBeGreaterThan(0);
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.scrollY)).toBe(y);
  });
});

// ---------- evidence for the evaluator ----------

test("screenshots: evidence by weight and by trend, and the checklist", async ({ page }, info) => {
  await gotoBoard(page);
  mkdirSync("factory/evidence", { recursive: true });
  const name = info.project.name;
  await page.locator("#evidence").screenshot({ path: `factory/evidence/s6-evidence-weight-${name}.png` });
  await page.getByTestId("order-trend").click();
  await page.locator("#evidence").screenshot({ path: `factory/evidence/s6-evidence-trend-${name}.png` });
  await page.locator("#checklist").screenshot({ path: `factory/evidence/s6-checklist-${name}.png` });
});

test.describe("US3 without JavaScript", () => {
  test("the link is a plain fragment anchor", async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ baseURL, javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto("/");
    await expect(page.getByTestId("read-full-math")).toHaveAttribute("href", "#math-title");
    await page.getByTestId("read-full-math").click();
    await expect(page.locator("#math-title")).toBeInViewport();
    await ctx.close();
  });
});
