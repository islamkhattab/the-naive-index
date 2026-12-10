import { describe, expect, it } from "vitest";
import { cards } from "@/config/cards";

function strings(v: unknown): string[] {
  if (typeof v === "string") return [v];
  if (v && typeof v === "object") return Object.values(v).flatMap(strings);
  return [];
}

describe("config/cards.ts", () => {
  it("has unique ids and files", () => {
    expect(new Set(cards.specs.map((s) => s.id)).size).toBe(cards.specs.length);
    expect(new Set(cards.specs.map((s) => s.file)).size).toBe(cards.specs.length);
  });
  it("uses the three exact sizes", () => {
    expect(cards.specs.map((s) => [s.id, s.width, s.height])).toEqual([
      ["og", 1200, 630],
      ["age-well", 1200, 675],
      ["receipt", 1080, 1080],
    ]);
  });
  it("budgets 300 KB per card", () => {
    expect(cards.maxBytes).toBe(300_000);
  });
  it("links are https templates", () => {
    expect(cards.links.xIntent.startsWith("https://")).toBe(true);
    expect(cards.links.linkedIn.startsWith("https://")).toBe(true);
  });
  it("has no @ and no hex colors in any string", () => {
    for (const s of strings(cards)) {
      expect(s).not.toContain("@");
      expect(s).not.toMatch(/#[0-9a-f]{3,6}\b/i);
    }
  });
});
