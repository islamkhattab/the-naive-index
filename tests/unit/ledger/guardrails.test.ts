import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const FILES = ["components/Checklist.tsx", "components/ChecklistMathLink.tsx", "components/Evidence.tsx"];
const src = (f: string) => readFileSync(join(process.cwd(), f), "utf8");
/** Drop comments so prose in them is not mistaken for JSX text. */
const code = (f: string) => src(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

describe("spec 006 guardrails", () => {
  it("uses no hex colours (theme tokens only)", () => {
    for (const f of FILES) expect(code(f), f).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
  it("uses the pin colour only for the one dot in Checklist", () => {
    const pin = /\b(?:bg|text|border)-pin\b/g;
    expect(code("components/Checklist.tsx").match(pin) ?? []).toHaveLength(1);
    expect(code("components/ChecklistMathLink.tsx")).not.toMatch(pin);
    expect(code("components/Evidence.tsx")).not.toMatch(pin);
  });
  it("has no hard-coded JSX text: copy comes from config", () => {
    for (const f of FILES) {
      // text between a closing ">" of a tag and the next "<", outside braces; "=>" and generics are skipped
      const text = [...code(f).matchAll(/(?<![=-])>([^<>{}=();&|]*[A-Za-z][^<>{}=();&|]*)</g)].map((m) => m[1].trim()).filter(Boolean);
      expect(text, f).toEqual([]);
    }
  });
});
