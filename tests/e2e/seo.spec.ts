/** Search discovery: what the static build actually serves (PR #1). Runs on desktop and mobile. */
import { expect, test } from "@playwright/test";
import { site } from "@/config/site";

test("the page has exactly one canonical link, at the site URL", async ({ page }) => {
  await page.goto("/");
  const canonical = page.locator('head link[rel="canonical"]');
  await expect(canonical).toHaveCount(1);
  await expect(canonical).toHaveAttribute("href", site.url);
});

test("the page carries the Google Search Console verification tag", async ({ page }) => {
  await page.goto("/");
  const tag = page.locator('head meta[name="google-site-verification"]');
  await expect(tag).toHaveCount(1);
  await expect(tag).toHaveAttribute("content", site.googleSiteVerification);
});

test("sitemap.xml ships and lists the canonical URL", async ({ request }) => {
  const res = await request.get("/sitemap.xml");
  expect(res.ok()).toBe(true);
  expect(res.headers()["content-type"]).toContain("xml");
  const body = await res.text();
  expect(body.match(/<loc>/g)).toHaveLength(1);
  expect(body).toContain(`<loc>${site.url}</loc>`);
});

test("robots.txt ships, allows crawling and names the sitemap", async ({ request }) => {
  const res = await request.get("/robots.txt");
  expect(res.ok()).toBe(true);
  const robots = await res.text();
  expect(robots).toMatch(/^User-agent: \*$/m);
  expect(robots).toMatch(/^Allow: \/$/m);
  expect(robots).not.toMatch(/^Disallow:\s*\/\s*$/m);
  expect(robots).toMatch(new RegExp(`^Sitemap: ${site.url.replace(/[.]/g, "\\.")}/sitemap\\.xml$`, "m"));
});
