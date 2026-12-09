/** config/tokens.ts and the Tailwind @theme in app/globals.css must hold the same PRD §2 colors. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { colors } from "@/config/tokens";

const css = readFileSync(new URL("../../../app/globals.css", import.meta.url), "utf8");
const theme = css.slice(css.indexOf("@theme"), css.indexOf("}", css.indexOf("@theme")));
const declared = Object.fromEntries(
  [...theme.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2].toLowerCase()]),
);

describe("color tokens", () => {
  it("tokens.ts matches every hex color in the @theme block", () => {
    expect(declared).toEqual(colors);
  });
});
