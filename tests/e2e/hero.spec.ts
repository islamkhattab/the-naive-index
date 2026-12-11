/** Corkboard hero checks (spec 002). Runs on the desktop (1280) and mobile (390) projects. */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { site } from "../../config/site";
import { zones } from "../../config/zones";

const isMobile = (page: Page) => (page.viewportSize()?.width ?? 0) < 768;

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test.describe("header chip", () => {
  test.use({ timezoneId: "Asia/Tokyo" });
  test("shows ET times whatever the visitor's timezone", async ({ page }) => {
    await page.clock.setFixedTime("2026-12-08T19:30:00Z");
    await page.goto("/");
    await expect(page.getByText("UPDATED 2:00 PM ET · NEXT DROP 4:00 PM")).toBeVisible();
  });
  test("says SOON when the next drop has passed", async ({ page }) => {
    await page.clock.setFixedTime("2026-12-08T21:01:00Z");
    await page.goto("/");
    await expect(page.getByText("UPDATED 2:00 PM ET · NEXT DROP SOON")).toBeVisible();
  });
});

test("gauge", async ({ page }) => {
  const gauge = page.getByRole("img", { name: "Patience-o-Meter: 46 of 100, 47 Tabs Open" });
  await expect(gauge).toBeVisible();
  await expect(gauge.locator("g[transform^='rotate(82.8']")).toHaveCount(1);
  await expect(page.getByText("46", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("47 Tabs Open", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Small steady buys only. Fed decision Dec 9.")).toBeVisible();
});

test("verdict", async ({ page }) => {
  await expect(page.getByText("Q1 2027 VERDICT · DEC 8")).toBeVisible();
  await expect(page.getByText("Leaning bull-moderate, not confirmed").first()).toBeVisible();
  const sticky = page.locator("section[aria-labelledby='verdict-title']");
  for (const [word, n] of [["BULLISH", 2], ["IMPROVING", 3], ["PENDING", 2], ["BEARISH", 2]] as const) {
    await expect(sticky.locator(`[data-stamp]`, { hasText: word }).locator("xpath=../span[2]")).toHaveText(String(n));
  }
  await expect(sticky.getByText("Confirms at 3–4 bullish; Dec 9 and 10 can flip two.")).toBeVisible();
  if (!isMobile(page)) await expect(page.getByText("me, today")).toBeVisible();
});

test("share", async ({ page, context }) => {
  const trigger = isMobile(page) ? page.getByRole("button", { name: "Share today's vibe" }) : page.getByRole("button", { name: "Share today's vibe" });
  await expect(trigger).toBeVisible();
  await expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
  const box = await trigger.boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(44);
  expect(box!.height).toBeGreaterThanOrEqual(44);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await trigger.click();
  await expect(page.locator("dialog#share-sheet")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog#share-sheet")).toBeHidden();
  // When the sheet cannot open (showModal throws) it leaves the event alone and the s2 fallback copies the link.
  await page.evaluate(() => {
    HTMLDialogElement.prototype.showModal = () => {
      throw new Error("blocked for the fallback test");
    };
  });
  await trigger.click();
  await expect(page.locator("dialog#share-sheet")).toBeHidden();
  await expect(page.locator("#share-status")).toHaveText("Link copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(site.url);
});

test("share is suppressed when a share sheet takes over", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.evaluate(() => window.addEventListener("naive:share-open", (e) => e.preventDefault()));
  await page.getByRole("button", { name: "Share today's vibe" }).click();
  await expect(page.locator("#share-status")).toHaveText("");
});

test("above the fold", async ({ page }) => {
  test.skip(isMobile(page), "desktop only (SC-001)");
  for (const loc of [
    page.getByRole("heading", { level: 1 }),
    page.getByText("UPDATED 2:00 PM ET"),
    page.getByText("47 Tabs Open", { exact: true }).first(),
    page.getByText("me, today"),
    page.locator("section[aria-labelledby='verdict-title'] p.font-marker"),
  ]) {
    const b = await loc.boundingBox();
    expect(b!.y + b!.height).toBeLessThanOrEqual(800);
  }
});

test("caution tape", async ({ page }) => {
  const tape = page.getByRole("note");
  await expect(tape).toHaveText("Fed decision Dec 9 · CPI Dec 10, 8:30am · Do not trade the headline");
  await expect(page.locator("[aria-hidden='true'][class*='repeating-linear-gradient']")).toHaveCount(2);
  expect(await tape.evaluate((el) => el.getAnimations().length)).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("intro", async ({ page }) => {
  if (isMobile(page)) {
    await expect(page.getByText(site.introShort)).toBeVisible();
    await expect(page.getByText(site.intro)).toBeHidden();
  } else {
    await expect(page.getByText(site.intro)).toBeVisible();
    await expect(page.getByText(site.introShort)).toBeHidden();
  }
  await expect(page.locator("section[aria-label='How this works'] ol > li")).toHaveText(
    site.steps.map((s, i) => new RegExp(`^${i + 1}${s}`)),
  );
});

test("zones", async ({ page }) => {
  const card = page.locator("section[aria-labelledby='zones-title']");
  await expect(card.locator("li")).toHaveCount(5);
  for (const z of zones) await expect(card).toContainText(`${z.min}–${z.max} ${z.name} · ${z.playbook}`);
  const here = card.locator("li[aria-current='true']");
  await expect(here).toContainText("47 Tabs Open");
  await expect(here).toContainText(site.zonesCard.current);
});

test("outro", async ({ page }) => {
  for (const p of site.outro.body) await expect(page.getByText(p)).toBeVisible();
  await expect(page.getByText(site.outro.signoff)).toBeVisible();
  await expect(page.getByText(site.outro.photoCaption)).toBeVisible();
  for (const key of ["linkedin", "x", "github"] as const) {
    const link = page.getByRole("link", { name: site.stickers[key], exact: true });
    // HR-04 (operator): a null link renders no sticker, so assert the absence until the URL is supplied.
    if (!site.links[key]) {
      await expect(link).toHaveCount(0);
      continue;
    }
    await expect(link).toHaveAttribute("href", site.links[key] as string);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noopener/);
  }
});

test("footer", async ({ page }) => {
  const footer = page.locator("footer");
  await expect(footer.getByText(site.disclaimer)).toBeVisible();
  await expect(footer.getByText(site.sources)).toBeVisible();
  await expect(footer.getByRole("link", { name: site.fredNotice })).toHaveAttribute("href", site.fredUrl);
});

test("no monetization", async ({ page }) => {
  const body = await page.locator("body").innerText();
  expect(body).not.toMatch(/\b(tip jar|donat|buy me a coffee|affiliate|sponsor)/i);
});

test("sticky bar", async ({ page }) => {
  const bar = page.locator("div.sticky").filter({ hasText: "THE NAIVE INDEX" }).first();
  if (!isMobile(page)) {
    await expect(bar).toBeHidden();
    return;
  }
  await expect(bar).toBeVisible();
  await expect(bar.getByRole("button", { name: "Share today's vibe" })).toBeVisible();
  await page.getByRole("heading", { name: site.outro.heading }).scrollIntoViewIfNeeded();
  await page.getByRole("heading", { name: site.outro.heading }).evaluate((el) => el.scrollIntoView());
  await expect(bar).toBeVisible();
  expect(await bar.evaluate((el) => el.getBoundingClientRect().top)).toBe(0);
});

for (const width of [320, 390, 768]) {
  test(`overflow and targets at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    const small = await page.evaluate(() =>
      [...document.querySelectorAll("a, button")]
        .filter((el) => !el.closest(".sr-only, #evidence") && !el.matches("[href='#evidence']"))
        .map((el) => ({ el, r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.width > 0 && r.height > 0 && (r.width < 44 || r.height < 44))
        .map(({ el }) => `${el.tagName} ${el.textContent?.trim().slice(0, 30)}`),
    );
    expect(small).toEqual([]);
  });
}

test.describe("motion", () => {
  test("reduced motion: no running animation, needle at its place", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length);
    expect(running).toBe(0);
    await expect(page.locator("svg[role='img'] g[transform^='rotate(82.8']")).toHaveCount(1);
  });
  test("one needle sweep and nothing else", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    const targets = await page.evaluate(() =>
      document.getAnimations().map((a) => (a.effect as KeyframeEffect).target?.closest("svg[role='img']") !== null),
    );
    expect(targets.length).toBeLessThanOrEqual(1);
    expect(targets.every(Boolean)).toBe(true);
  });
});

test("axe, landmarks and layout shift", async ({ page }) => {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("main")).toHaveCount(1);
  await expect(page.locator("footer")).toHaveCount(1);
  const small = await page.evaluate(() => {
    const bad: string[] = [];
    for (const el of document.body.querySelectorAll("*")) {
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim());
      const r = el.getBoundingClientRect();
      if (!own || r.width === 0 || el.closest(".sr-only")) continue;
      let p: Element | null = el;
      while (p && getComputedStyle(p).backgroundColor === "rgba(0, 0, 0, 0)") p = p.parentElement;
      if (p === document.body) {
        const cs = getComputedStyle(el);
        if (parseFloat(cs.fontSize) < 24 || Number(cs.fontWeight) < 700) bad.push(el.textContent!.trim().slice(0, 30));
      }
    }
    return bad;
  });
  expect(small).toEqual([]);
  const cls = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let sum = 0;
        new PerformanceObserver((l) => {
          for (const e of l.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) if (!e.hadRecentInput) sum += e.value;
        }).observe({ type: "layout-shift", buffered: true });
        setTimeout(() => resolve(sum), 1000);
      }),
  );
  expect(cls).toBeLessThanOrEqual(0.1);
});

test.describe("review round 1", () => {
  for (const width of [320, 390, 1024, 1280]) {
    test(`CR1: the gauge fits inside its sheet at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const gauge = await page.getByRole("img", { name: /Patience-o-Meter: 46 of 100/ }).boundingBox();
      const sheet = await page.locator("section[aria-labelledby='meter-title']").boundingBox();
      expect(gauge!.x).toBeGreaterThanOrEqual(sheet!.x - 1);
      expect(gauge!.x + gauge!.width).toBeLessThanOrEqual(sheet!.x + sheet!.width + 1);
      expect(gauge!.y + gauge!.height).toBeLessThanOrEqual(sheet!.y + sheet!.height + 1);
      // The sheet itself must stay inside the viewport (a wide gauge once pushed it past the edge, clipped by <main>).
      expect(sheet!.x + sheet!.width).toBeLessThanOrEqual(width + 4);
      expect(gauge!.x + gauge!.width).toBeLessThanOrEqual(width);
    });
  }

  test("TA6: one needle sweep when motion is allowed, none under reduce, same resting place", async ({ page }) => {
    const needle = "svg[role='img'] g[transform^='rotate(82.8'] > g";
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(1);
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState === "finished"));
    const moving = await page.locator(needle).boundingBox();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    const still = await page.locator(needle).boundingBox();
    for (const k of ["x", "y", "width", "height"] as const) expect(still![k]).toBeCloseTo(moving![k], 0);
  });

  test("TA7: section order (intro, gauge, verdict, how it moves, zones, tape, evidence, outro, footer)", async ({ page }) => {
    const tops: number[] = [];
    for (const sel of [
      "section[aria-label='How this works']",
      "#meter-title",
      "#verdict-title",
      "#how-title",
      "#zones-title",
      "[role='note']",
      "#evidence",
      "#outro-title",
      "footer",
    ]) {
      tops.push(await page.locator(sel).first().evaluate((el) => el.getBoundingClientRect().top + window.scrollY));
    }
    // Gauge and verdict share a row on desktop, so allow equal-or-greater; everything else must descend.
    const [intro, gauge, verdict, how, zonesTop, tape, ev, outro, foot] = tops;
    expect(gauge).toBeGreaterThan(intro);
    if (isMobile(page)) expect(verdict).toBeGreaterThan(gauge);
    expect(how).toBeGreaterThan(verdict);
    expect(zonesTop).toBeGreaterThanOrEqual(how - 1);
    if (isMobile(page)) expect(zonesTop).toBeGreaterThan(how);
    expect(tape).toBeGreaterThan(zonesTop);
    expect(ev).toBeGreaterThan(tape);
    expect(outro).toBeGreaterThan(ev);
    expect(foot).toBeGreaterThan(outro);
  });

  test("TA7: the skip link clears the sticky bar", async ({ page }) => {
    test.skip(!isMobile(page), "the bar only exists on phones");
    await page.getByRole("link", { name: "Skip to the evidence" }).focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);
    const bar = await page.locator("div.sticky").first().boundingBox();
    const ev = await page.locator("#evidence").boundingBox();
    expect(ev!.y).toBeGreaterThanOrEqual(bar!.y + bar!.height - 1);
  });
});
