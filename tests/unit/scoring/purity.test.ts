import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const FILES = ["score", "status", "verdict", "calendar", "history", "board"];

describe("lib/ stays pure (constitution principle 4)", () => {
  for (const name of FILES) {
    describe(`lib/${name}.ts`, () => {
      const text = readFileSync(`lib/${name}.ts`, "utf8");
      it("has no Date.now() and no argless new Date()", () => {
        expect(text).not.toMatch(/Date\.now\(/);
        expect(text).not.toMatch(/new Date\(\s*\)/);
      });
      it("imports no node: or fs modules", () => {
        expect(text).not.toMatch(/from\s+["']node:/);
        expect(text).not.toMatch(/from\s+["']fs["']/);
      });
      it("does not import config", () => {
        expect(text).not.toMatch(/from\s+["']@\/config/);
      });
    });
  }
});
