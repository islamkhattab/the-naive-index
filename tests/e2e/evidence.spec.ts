/** Evidence board checks (stream s3). Runs on desktop (1280) and mobile (390) against the static export. */
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { Evidence } from "@/components/Evidence";
import { SignalCard } from "@/components/SignalCard";
import { Stamp } from "@/components/Stamp";
import { formatDate, groupSignals } from "@/components/evidence-model";
import { signals as configs } from "@/config/signals.config";
import { site } from "@/config/site";
import raw from "@/data/latest.json";
import { Latest, type BoardSignal } from "@/lib/schema";

const fixture = Latest.parse(raw);
const copy = site.evidence;

// ---------- helpers ----------

async function gotoBoard(page: Page) {
  await page.goto("/");
  await expect(page.locator("#evidence article")).toHaveCount(12);
}
/** Since spec 006 the default order is by weight, so "brent" is past the first 4 at 390px: reveal all cards. */
async function revealAll(page: Page, info: TestInfo) {
  if (!isMobile(info)) return;
  await expect(card(page, "brent")).toBeHidden(); // collapsed first, so the click below is what reveals it
  await page.getByTestId("show-all").click();
}
const card = (page: Page, id: string) => page.locator(`#card-${id}`);
const flipButton = (c: Locator) => c.getByRole("button", { name: /^Flip/ });
const isMobile = (info: TestInfo) => info.project.name === "mobile";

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

/** Render a React element to static markup and load it with the built stylesheet (research R14). */
async function renderVariant(page: Page, element: ReactElement, width = 360) {
  const html = renderToStaticMarkup(element);
  await page.setContent(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>variant</title><style>${builtCss()}</style></head><body><main style="width:${width}px;padding:16px">${html}</main></body></html>`,
  );
}

function variantCard(id: string, patch: Partial<BoardSignal>): ReactElement {
  const signals = fixture.signals.map((s) => (s.id === id ? ({ ...s, ...patch } as BoardSignal) : s));
  const model = groupSignals(signals, configs, { copy, boardAsOf: fixture.asOf })
    .flatMap((g) => g.cards)
    .find((c) => c.signal.id === id)!;
  return createElement(SignalCard, { card: model, copy });
}

// ---------- variant harness ----------

test.describe("variant harness", () => {
  test("renders a Neutral stamp with the built stylesheet", async ({ page }) => {
    await renderVariant(page, createElement(Stamp, { status: "neutral" }));
    const stamp = page.locator("[data-stamp=neutral]");
    await expect(stamp).toHaveText("NEUTRAL");
    await expect(stamp).toHaveCSS("background-color", "rgb(226, 217, 195)");
    await expect(stamp).toHaveCSS("border-top-style", "dashed");
    await expect(stamp).toHaveCSS("border-top-width", "2px");
    await expect(stamp).toHaveCSS("opacity", "1");
  });
});

// ---------- US1: rumor next to receipt ----------

test.describe("US1 rumor next to receipt", () => {
  test.beforeEach(async ({ page }) => gotoBoard(page));

  test("one card per signal, grouped in status order", async ({ page }) => {
    await page.getByTestId("order-trend").click(); // the default is "By weight" since spec 006
    const headings = await page.locator("#evidence-groups h3").allTextContents();
    expect(headings).toEqual(["Bullish · 2", "Improving · 3", "Pending · 4", "Bearish · 2", "Neutral · 1"]);
    for (const s of fixture.signals) await expect(card(page, s.id)).toHaveCount(1);
  });

  test("post anatomy and parody guardrails", async ({ page }) => {
    await expect(page.locator("#evidence img")).toHaveCount(0);
    const text = await page.locator("#evidence").innerText();
    expect(text).not.toContain("@");
    for (const c of configs) {
      const a = card(page, c.id);
      await expect(a.getByTestId("avatar")).toHaveText(c.post.initials);
      await expect(a).toContainText(c.post.name);
      await expect(a).toContainText(`Overheard on ${c.post.where} · parody`);
      await expect(a).toContainText(c.post.text);
    }
  });

  test("data receipts carry label, stamp, value, note, thresholds, one source link and as-of", async ({ page }, info) => {
    test.skip(isMobile(info), "visibility checks run on desktop");
    for (const s of fixture.signals.filter((x) => x.source.kind === "fred")) {
      const c = configs.find((x) => x.id === s.id)!;
      const a = card(page, s.id);
      await expect(a.getByRole("heading", { level: 4, name: c.label })).toBeVisible();
      await expect(a.locator(`[data-stamp=${s.status}]`)).toHaveText(site.evidence.statusWord[s.status]);
      await expect(a).toContainText(s.display);
      await expect(a).toContainText(s.note);
      await expect(a).toContainText(`▲ BULLISH IF ${c.bullIf}`);
      await expect(a).toContainText(`▼ BEARISH IF ${c.bearIf}`);
      const links = a.locator("a[href^='https://']");
      await expect(links).toHaveCount(1);
      if (s.source.kind === "fred") await expect(links).toHaveAttribute("href", s.source.url);
      await expect(links).toContainText(c.source.name.split(" ")[0] === "FRED" ? "FRED" : c.source.name);
      await expect(a).toContainText(`as of ${formatDate(s.asOf!)}`);
    }
    await expect(card(page, "yield10").getByTestId("sparkline")).toBeVisible();
  });

  test("human-read receipts", async ({ page }, info) => {
    test.skip(isMobile(info), "visibility checks run on desktop");
    for (const id of ["spy", "aiTrade", "hySpread"]) {
      const s = fixture.signals.find((x) => x.id === id)!;
      const a = card(page, id);
      await expect(a).toContainText("READ BY A HUMAN · Dec 7");
      await expect(a).toContainText(s.display);
      await expect(a).toContainText(s.note);
      const link = a.getByRole("link", { name: /chart/ });
      if (s.source.kind === "human") await expect(link).toHaveAttribute("href", s.source.url!); // read fixture: url set
      await expect(link).toBeVisible();
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await expect(a).toContainText("Good until Dec 14");
      await expect(a.locator("svg")).toHaveCount(0);
    }
  });
});

// ---------- US2: flip ----------

test.describe("US2 flip", () => {
  test.beforeEach(async ({ page }, info) => {
    await gotoBoard(page);
    await revealAll(page, info);
  });

  test("click flips only the target card", async ({ page }) => {
    const y = card(page, "brent");
    await expect(y.locator("[data-face=back]")).toHaveAttribute("inert", "");
    await flipButton(y).click();
    await expect(y.getByRole("region", { name: "Brent oil" })).toBeVisible();
    await expect(y.getByRole("region")).toContainText("Why it matters:");
    await expect(y.getByRole("region")).toContainText("WEIGHT 10%");
    await expect(y.getByRole("region")).toContainText(`Watch for: ${configs.find((c) => c.id === "brent")!.watchFor}`);
    await expect(y.getByRole("region")).toContainText("SOURCE FRED DCOILBRENTEU");
    await expect(card(page, "breakeven10").getByRole("region")).toBeHidden();
    await expect(card(page, "breakeven10").locator("[data-face=front]")).toBeVisible();
  });

  test("keyboard: Enter then Space toggle, focus stays, inactive face is inert and out of tab order", async ({ page }) => {
    const y = card(page, "brent");
    const btn = flipButton(y);
    await btn.focus();
    await page.keyboard.press("Enter");
    await expect(btn).toHaveAttribute("aria-expanded", "true");
    expect(await btn.evaluate((b) => document.activeElement === b)).toBe(true);
    const front = y.locator("[data-face=front]");
    await expect(front).toHaveAttribute("inert", "");
    await expect(front).toHaveCSS("visibility", "hidden");
    await page.keyboard.press("Space");
    await expect(btn).toHaveAttribute("aria-expanded", "false");
    expect(await btn.evaluate((b) => document.activeElement === b)).toBe(true);
    const back = y.locator("[data-face=back]");
    await expect(back).toHaveAttribute("inert", "");
    await expect(back).toHaveCSS("visibility", "hidden");
    await page.keyboard.press("Tab");
    expect(await back.evaluate((el) => el.contains(document.activeElement))).toBe(false);
    expect(await page.locator("#evidence article [aria-live]").count()).toBe(0);
  });

  test("flip back returns the receipt, name contains the visible text in both states, target is 44px", async ({ page }) => {
    const y = card(page, "brent");
    const btn = flipButton(y);
    expect(await btn.getAttribute("aria-label")).toContain("Flip: why it matters");
    await btn.click();
    await expect(btn).toContainText("Flip back to receipt");
    expect(await btn.getAttribute("aria-label")).toContain("Flip back to receipt");
    await expect(btn).toHaveAttribute("aria-expanded", "true");
    const box = (await btn.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
    await btn.click();
    await expect(y.locator("[data-face=front]")).toBeVisible();
    await expect(y.getByRole("region")).toBeHidden();
  });

});

test.describe("US2 motion", () => {
  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    test("no animation or transition", async ({ page }, info) => {
      await gotoBoard(page);
      await revealAll(page, info);
      const y = card(page, "brent");
      await flipButton(y).click();
      const face = y.locator("[data-face=back]");
      await expect(face).toBeVisible();
      expect(await face.evaluate((el) => getComputedStyle(el).transitionProperty)).toBe("none");
      const n = await face.evaluate(
        (el) => new Promise<number>((r) => requestAnimationFrame(() => r(el.getAnimations().length))),
      );
      expect(n).toBe(0);
    });
  });
  test.describe("no preference", () => {
    test.use({ reducedMotion: "no-preference" });
    test("control: a flip animates", async ({ page }, info) => {
      await gotoBoard(page);
      await revealAll(page, info);
      const y = card(page, "brent");
      const face = y.locator("[data-face=back]");
      await face.evaluate((el) => {
        (window as unknown as { __seen: number }).__seen = 0;
        const tick = () => {
          const w = window as unknown as { __seen: number };
          w.__seen = Math.max(w.__seen, el.getAnimations().length);
          requestAnimationFrame(tick);
        };
        tick();
      });
      await flipButton(y).click();
      await expect.poll(() => page.evaluate(() => (window as unknown as { __seen: number }).__seen)).toBeGreaterThan(0);
    });
  });
});

// ---------- US3: honest states ----------

test.describe("US3 honest states", () => {
  test("legend precedes the groups and shows the verdict counts", async ({ page }) => {
    await gotoBoard(page);
    const legend = page.getByTestId("stamp-legend");
    await expect(legend).toContainText("BULLISH");
    await expect(legend).toContainText("= what it means for stocks");
    const text = (await legend.innerText()).replace(/\s+/g, " ");
    expect(text).toMatch(/BULLISH 2 IMPROVING 3 PENDING 2 BEARISH 2/);
    const before = await page.evaluate(() => {
      const l = document.querySelector("[data-testid=stamp-legend]")!;
      const g = document.getElementById("evidence-groups")!;
      return !!(l.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    expect(before).toBe(true);
  });

  test("context and event tiles", async ({ page }) => {
    await gotoBoard(page);
    await expect(card(page, "jobs")).toContainText("CONTEXT ONLY");
    await expect(card(page, "jobs").locator("[data-face=front]")).not.toContainText("WEIGHT");
    await expect(card(page, "fomc")).toContainText("Dec 9");
    await expect(card(page, "fomc")).toContainText("in 1 day, 0 h");
    await expect(card(page, "fomc").locator("[data-stamp=pending]")).toHaveText("PENDING");
    await expect(card(page, "fomc")).toContainText(configs.find((c) => c.id === "fomc")!.post.text);
    await expect(card(page, "cpiDate")).toContainText("Dec 10, 8:30am");
    await expect(card(page, "cpiDate")).toContainText("in 1 day, 18 h");
    await expect(card(page, "fedPath").locator("[data-face=back]")).toContainText("WEIGHT 15%");
  });

  test("Neutral stamp is dashed zone-3 at full opacity", async ({ page }) => {
    await renderVariant(page, variantCard("brent", { status: "neutral" }));
    const stamp = page.locator("#card-brent [data-stamp=neutral]");
    await expect(stamp).toHaveText("NEUTRAL");
    await expect(stamp).toHaveCSS("background-color", "rgb(226, 217, 195)");
    await expect(stamp).toHaveCSS("border-top-style", "dashed");
    await expect(stamp).toHaveCSS("border-top-width", "2px");
    await expect(stamp).toHaveCSS("opacity", "1");
  });

  test("stale receipt: zone-3, dashed, strip, value and source kept, contrast passes", async ({ page }) => {
    await renderVariant(page, variantCard("brent", { stale: true, asOf: "2026-12-04" }));
    const front = page.locator("#card-brent [data-face=front]");
    await expect(front).toHaveCSS("background-color", "rgb(226, 217, 195)");
    await expect(front).toHaveCSS("border-top-style", "dashed");
    await expect(front).toHaveCSS("opacity", "1");
    await expect(front).toContainText("STALE · last updated Dec 4");
    await expect(front).toContainText("⚠");
    await expect(front).toContainText("$91");
    await expect(front.getByRole("link")).toHaveCount(1);
    const res = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
    expect(res.violations).toEqual([]);
    mkdirSync("factory/evidence", { recursive: true });
    await page.locator("#card-brent").screenshot({ path: "factory/evidence/s3-stale.png" });
  });

  test("stale and Neutral stack; a human reading flagged stale upstream keeps the stale treatment", async ({ page }) => {
    await renderVariant(page, variantCard("spy", { stale: true, status: "neutral" }));
    const a = page.locator("#card-spy");
    await expect(a.locator("[data-stamp=neutral]")).toBeVisible();
    await expect(a.locator("[data-face=front]")).toContainText("STALE · last updated Dec 7");
  });

  test("all-stale board shows the delayed note", async ({ page }) => {
    const stale = { ...fixture, signals: fixture.signals.map((s) => ({ ...s, stale: true })) };
    await renderVariant(page, createElement(Evidence, { board: stale }), 1000);
    await expect(page.getByTestId("all-stale")).toContainText("Data delayed: showing the last known receipts");
    await renderVariant(page, createElement(Evidence, { board: fixture }), 1000);
    await expect(page.getByTestId("all-stale")).toHaveCount(0);
  });
});

// ---------- US4: mobile ----------

test.describe("US4 mobile evidence", () => {
  test.beforeEach(async ({ page }) => gotoBoard(page));

  test("one column, four cards, Show all", async ({ page }, info) => {
    test.skip(!isMobile(info), "mobile only");
    const visible = page.locator("#evidence article:visible");
    await expect(visible).toHaveCount(4);
    const lefts = await visible.evaluateAll((els) => els.map((e) => Math.round(e.parentElement!.getBoundingClientRect().left)));
    expect(new Set(lefts).size).toBe(1);
    const btn = page.getByTestId("show-all");
    await expect(btn).toHaveText("Show all 12 cards ↓");
    expect((await btn.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await page.getByTestId("order-trend").click(); // the default is "By weight" since spec 006
    await expect(page.locator("#evidence-groups h3")).toHaveCount(5);
    // Collapsed, headings whose cards are all hidden are hidden too (s10); the first group stays.
    await expect(page.locator("#evidence-groups h3").first()).toBeVisible();
    await expect(page.locator("#evidence-groups article:visible")).toHaveCount(4);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

  test("Show all focuses the 5th card, announces, and Show fewer keeps focus", async ({ page }, info) => {
    test.skip(!isMobile(info), "mobile only");
    const btn = page.getByTestId("show-all");
    await btn.click();
    await expect(page.locator("#evidence article:visible")).toHaveCount(12);
    const fifth = page.locator("#evidence article").nth(4);
    await expect(fifth).toBeFocused();
    await expect(page.getByTestId("show-all-status")).toHaveText("Showing all 12 cards");
    await expect(btn).toHaveText("Show fewer");
    await expect(btn).toHaveAttribute("aria-expanded", "true");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await btn.click();
    await expect(btn).toBeFocused();
    await expect(page.locator("#evidence article:visible")).toHaveCount(4);
    await expect(page.getByTestId("show-all-status")).toHaveText("");
  });

  test("desktop hides the control and shows every card", async ({ page }, info) => {
    test.skip(isMobile(info), "desktop only");
    await expect(page.getByTestId("show-all")).toBeHidden();
    await expect(page.locator("#evidence article:visible")).toHaveCount(12);
  });
});

test("never-read human signal renders 'Not read yet' as stale, with no link", async ({ page }) => {
  const spy = fixture.signals.find((s) => s.id === "spy")!;
  await renderVariant(
    page,
    variantCard("spy", {
      asOf: null,
      stale: true,
      source: { ...spy.source, kind: "human", name: "Read by a human", url: "" as never, readAt: null, expiresAt: null },
    }),
  );
  const front = page.locator("#card-spy [data-face=front]");
  await expect(front).toContainText("Not read yet");
  await expect(front).not.toContainText(spy.display);
  await expect(front).not.toContainText(spy.note);
  await expect(front.getByTestId("sparkline")).toHaveCount(0);
  await expect(front).toHaveCSS("background-color", "rgb(226, 217, 195)");
  await expect(front.getByRole("link")).toHaveCount(0);
  const stamp = front.locator("[data-stamp=unread]");
  await expect(stamp).toHaveText(site.evidence.unreadStamp);
  await expect(front.locator("[data-stamp=neutral]")).toHaveCount(0);
  await expect(stamp).toHaveCSS("border-top-style", "dashed");
});

test("a board with an unread human signal: its stamp is not NEUTRAL, own trend group, legend unchanged", async ({ page }) => {
  const spy = fixture.signals.find((s) => s.id === "spy")!;
  const signals = fixture.signals.map((s) =>
    s.id === "spy"
      ? ({ ...s, asOf: null, stale: true, score: null, status: "neutral", source: { ...spy.source, kind: "human", name: "Read by a human", url: "" as never, readAt: null, expiresAt: null } } as BoardSignal)
      : s,
  );
  const board = { ...fixture, signals };
  await renderVariant(page, createElement(Evidence, { board }), 390);
  // v2: the context-only 10-yr is the one genuine Neutral card; the unread spy is not
  await expect(page.locator("#evidence [data-stamp=neutral]")).toHaveCount(1);
  await expect(page.locator("#card-yield10 [data-stamp=neutral]")).toHaveCount(1);
  await expect(page.locator("#card-spy [data-stamp=neutral]")).toHaveCount(0);
  await expect(page.locator("#card-spy [data-stamp=unread]")).toHaveText(site.evidence.unreadStamp);
  await expect(page.getByTestId("stamp-legend").locator("[data-stamp=unread], [data-stamp=neutral]")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("an empty board renders without Show all and without throwing", async ({ page }) => {
  await renderVariant(page, createElement(Evidence, { board: { ...fixture, signals: [] } }), 1000);
  await expect(page.locator("#evidence article")).toHaveCount(0);
  await expect(page.getByTestId("show-all")).toHaveCount(0);
});

// ---------- polish ----------

test.describe("edge cases", () => {
  test("long text stays inside a narrow card", async ({ page }) => {
    const long = "word".repeat(70);
    await renderVariant(page, variantCard("brent", { note: long, display: "x".repeat(60) }), 300);
    const a = page.locator("#card-brent");
    const overflow = await a.evaluate((el) => {
      (el as HTMLElement).style.rotate = "0deg";
      const box = el.getBoundingClientRect();
      return [...el.querySelectorAll("*")]
        .filter((c) => !(c instanceof SVGElement))
        .map((c) => ({ tag: c.tagName, right: c.getBoundingClientRect().right - box.right, left: box.left - c.getBoundingClientRect().left }))
        .filter((r) => r.right > 1 || r.left > 1);
    });
    expect(overflow).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test("tilt is identical across loads", async ({ page }) => {
    await gotoBoard(page);
    const read = () => page.locator("#evidence article").evaluateAll((els) => els.map((e) => (e as HTMLElement).style.rotate));
    const first = await read();
    await page.reload();
    await expect(page.locator("#evidence article")).toHaveCount(12);
    expect(await read()).toEqual(first);
  });

  test("every link and button under #evidence is at least 44px, and axe is clean", async ({ page }) => {
    await gotoBoard(page);
    const showAll = page.getByTestId("show-all");
    if (await showAll.isVisible()) {
      await showAll.click();
      await expect(page.locator("#evidence article:visible")).toHaveCount(12);
    }
    const small = await page.locator("#evidence a:visible, #evidence button:visible").evaluateAll((els) =>
      els
        .map((e) => {
          const r = e.getBoundingClientRect();
          return { t: e.textContent?.trim().slice(0, 20), w: Math.round(r.width), h: Math.round(r.height) };
        })
        .filter((r) => r.h < 44 || r.w < 44),
    );
    expect(small).toEqual([]);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });
});
