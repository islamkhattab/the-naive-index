/** Evidence board checks (stream s3). Runs on desktop (1280) and mobile (390) against the static export. */
import { readdirSync, readFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { Stamp } from "@/components/Stamp";

// ---------- helpers ----------

async function gotoBoard(page: Page) {
  await page.goto("/");
  await expect(page.locator("#evidence article")).toHaveCount(12);
}
const card = (page: Page, id: string) => page.locator(`#card-${id}`);
const flipButton = (c: Locator) => c.getByRole("button", { name: /^Flip: why it matters/ });
const isMobile = (info: TestInfo) => info.project.name === "mobile";

function builtCss(): string {
  const dir = join(process.cwd(), "out/_next/static");
  const files: string[] = [];
  const walk = (d: string) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith(".css")) files.push(p);
    }
  };
  walk(dir);
  return files.map((f) => readFileSync(f, "utf8")).join("\n");
}

/** Render a React element to static markup and load it with the built stylesheet (research R14). */
async function renderVariant(page: Page, element: ReactElement) {
  const html = renderToStaticMarkup(element);
  await page.setContent(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>variant</title><style>${builtCss()}</style></head><body><main>${html}</main></body></html>`,
  );
}

// ---------- harness spike (T005) ----------

test.describe("variant harness", () => {
  test("renders a Neutral stamp with the built stylesheet", async ({ page }) => {
    await renderVariant(page, Stamp({ status: "neutral" }));
    const stamp = page.locator("[data-stamp=neutral]");
    await expect(stamp).toHaveText("NEUTRAL");
    await expect(stamp).toHaveCSS("background-color", "rgb(226, 217, 195)");
    await expect(stamp).toHaveCSS("border-top-style", "dashed");
  });
});

export { gotoBoard, card, flipButton, isMobile, renderVariant, mkdirSync };
