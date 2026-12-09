import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { zones } from "@/config/zones";
import { ZoneId } from "@/lib/schema";
import { poses } from "@/components/mascot/poses";

describe("config/zones.ts", () => {
  it("covers 0-100 contiguously with no overlap", () => {
    const sorted = [...zones].sort((a, b) => a.min - b.min);
    expect(sorted[0].min).toBe(0);
    expect(sorted[sorted.length - 1].max).toBe(100);
    sorted.slice(1).forEach((z, i) => expect(z.min).toBe(sorted[i].max + 1));
  });
  it("has exactly one zone per ZoneId", () => {
    expect(zones.map((z) => z.id).sort()).toEqual([...ZoneId.options].sort());
  });
  it("uses the zone-1..5 tokens", () => {
    for (const z of zones) expect(z.color).toMatch(/^zone-[1-5]$/);
  });
  it("has a pose for every zone id", () => {
    for (const z of zones) expect(poses[z.id]).toBeTypeOf("function");
  });
});

describe("lib/hero.ts stays pure (constitution principle 4)", () => {
  const text = readFileSync("lib/hero.ts", "utf8");
  it("has no Date.now() and no argless new Date()", () => {
    expect(text).not.toMatch(/Date\.now\(/);
    expect(text).not.toMatch(/new Date\(\s*\)/);
  });
  it("imports no node modules and no config", () => {
    expect(text).not.toMatch(/from\s+["']node:/);
    expect(text).not.toMatch(/from\s+["']@\/config/);
  });
});
