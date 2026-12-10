import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { site } from "@/config/site";

const robots = readFileSync(new URL("../../../public/robots.txt", import.meta.url), "utf8");

describe("search discovery", () => {
  it("lists the one page at the site URL in the sitemap", () => {
    expect(sitemap()).toEqual([{ url: site.url }]);
  });
  it("robots.txt allows every crawler and blocks nothing", () => {
    expect(robots).toMatch(/^User-agent: \*$/m);
    expect(robots).toMatch(/^Allow: \/$/m);
    expect(robots).not.toMatch(/^Disallow:\s*\/\s*$/m);
  });
  it("robots.txt names the sitemap on its own line, at the site URL", () => {
    const lines = robots.split("\n").map((l) => l.trim());
    expect(lines).toContain(`Sitemap: ${site.url}/sitemap.xml`);
  });
});
