import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { site } from "@/config/site";

describe("search discovery", () => {
  it("lists the one page at the site URL in the sitemap", () => {
    expect(sitemap()).toEqual([{ url: site.url }]);
  });
  it("points robots.txt at the sitemap and allows crawling", () => {
    const robots = readFileSync("public/robots.txt", "utf8");
    expect(robots).toMatch(/^Allow: \/$/m);
    expect(robots).toContain(`Sitemap: ${site.url}/sitemap.xml`);
  });
});
