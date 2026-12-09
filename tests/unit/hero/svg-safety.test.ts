/** contracts/svg-art.md "Shared rules": Gauge and the five poses stay Satori-safe and token-colored. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Gauge } from "@/components/Gauge";
import { poses } from "@/components/mascot/poses";
import { colors } from "@/config/tokens";
import { zones } from "@/config/zones";

const ALLOWED = new Set(["svg", "g", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon"]);
const FORBIDDEN_ATTRS = ["style", "class", "clip-path", "mask", "filter", "mix-blend-mode"];
const TOKEN_VALUES = new Set<string>(Object.values(colors));

const label = "Patience-o-Meter: 45 of 100, 47 Tabs Open";
const artworks: [string, string][] = [
  ...[0, 45, 100].map((i): [string, string] => [`gauge-${i}`, renderToStaticMarkup(createElement(Gauge, { index: i, label }))]),
  ...zones.map((z): [string, string] => [`pose-${z.id}`, renderToStaticMarkup(createElement(poses[z.id]))]),
];

describe.each(artworks)("%s", (name, markup) => {
  it("uses only allowed tags", () => {
    const tags = [...markup.matchAll(/<([a-zA-Z][\w-]*)/g)].map((m) => m[1]);
    expect(tags.filter((t) => !ALLOWED.has(t))).toEqual([]);
  });
  it("has no forbidden attributes and no CSS variables", () => {
    for (const attr of FORBIDDEN_ATTRS) expect(markup).not.toMatch(new RegExp(`\\s${attr}=`));
    expect(markup).not.toContain("var(");
  });
  it("only paints with token colors", () => {
    const values = [...markup.matchAll(/\s(?:fill|stroke)="([^"]*)"/g)].map((m) => m[1]);
    expect(values.length).toBeGreaterThan(0);
    for (const v of values) expect(v === "none" || v === "transparent" || TOKEN_VALUES.has(v)).toBe(true);
  });
  it("stays under 15 KB", () => {
    expect(Buffer.byteLength(markup)).toBeLessThanOrEqual(15_360);
  });
  if (name.startsWith("gauge")) {
    it("is a labelled image", () => {
      expect(markup).toMatch(/<svg[^>]*role="img"/);
      expect(markup).toContain(`aria-label="${label}"`);
    });
  } else {
    it("is decorative", () => {
      expect(markup).toMatch(/<svg[^>]*aria-hidden="true"/);
    });
  }
});

describe("Gauge needle", () => {
  it("rotates 81 degrees at index 45", () => {
    expect(artworks.find(([n]) => n === "gauge-45")?.[1]).toContain("rotate(81 150 150)");
  });
  it("adds the sweep hook only when asked", () => {
    const withClass = renderToStaticMarkup(createElement(Gauge, { index: 45, label, needleClassName: "n" }));
    expect(withClass).toContain('class="n"');
    expect(withClass).toContain("--sweep-from:-81deg");
  });
});
