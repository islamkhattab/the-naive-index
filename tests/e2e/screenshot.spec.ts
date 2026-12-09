/** `npm run screenshot`: full-page PNGs at 1280 and 390 into factory/evidence/<STREAM or I0>/. */
import { test } from "@playwright/test";

const stream = process.env.STREAM ?? "I0";

for (const width of [1280, 390]) {
  test(`screenshot ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await page.screenshot({ path: `factory/evidence/${stream}/home-${width}.png`, fullPage: true });
  });
}
