/** Render pipeline: sizes, byte budget, determinism, speed, glyph guard (spec 005 T013). EVIDENCE=1 saves the PNGs. */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { loadFonts, renderCards, renderElement, type RenderedCard } from "@/cards/render";
import { cards } from "@/config/cards";
import { dec8, humanFeatured, longConfigs, longLabels, staleBoard } from "./fixtures";

const fonts = loadFonts();
let rendered: RenderedCard[];
let ms = 0;

function dims(png: Buffer) {
  return { w: png.readUInt32BE(16), h: png.readUInt32BE(20) };
}

function save(name: string, png: Buffer) {
  if (process.env.EVIDENCE !== "1") return;
  mkdirSync("factory/evidence/s5", { recursive: true });
  writeFileSync(`factory/evidence/s5/${name}`, png);
}

describe("renderCards (Dec 8)", () => {
  it("renders three cards in spec order within 20 s", async () => {
    const t = performance.now();
    rendered = await renderCards(dec8, fonts);
    ms = performance.now() - t;
    expect(rendered.map((r) => r.id)).toEqual(cards.specs.map((s) => s.id));
    expect(ms).toBeLessThan(20_000);
    for (const r of rendered) save(r.file, r.png);
  }, 30_000);

  it("has the exact width and height", () => {
    for (const spec of cards.specs) {
      const r = rendered.find((x) => x.id === spec.id)!;
      expect(dims(r.png)).toEqual({ w: spec.width, h: spec.height });
    }
  });

  it("stays within the byte budget", () => {
    for (const r of rendered) expect(r.png.length, r.file).toBeLessThanOrEqual(cards.maxBytes);
  });

  it("is byte-identical on a second render", async () => {
    const again = await renderCards(dec8, fonts);
    again.forEach((r, i) => expect(r.png.equals(rendered[i].png), r.file).toBe(true));
  }, 30_000);
});

describe("other boards render", () => {
  it("human-featured, stale and long-label boards fit the same canvases", async () => {
    const human = await renderCards(humanFeatured, fonts);
    save("age-well-human.png", human[1].png);
    const stale = await renderCards(staleBoard, fonts);
    save("age-well-stale.png", stale[1].png);
    const long = await renderCards(longLabels, fonts, longConfigs(cards.maxLen));
    save("og-long.png", long[0].png);
    save("receipt-long.png", long[2].png);
    for (const set of [human, stale, long]) {
      set.forEach((r, i) => {
        expect(dims(r.png)).toEqual({ w: cards.specs[i].width, h: cards.specs[i].height });
        expect(r.png.length).toBeLessThanOrEqual(cards.maxBytes);
      });
    }
  }, 60_000);
});

describe("glyph guard", () => {
  it("rejects a glyph no vendored font has", async () => {
    const el = createElement("div", { style: { display: "flex", fontFamily: "Inter" } }, "😀");
    await expect(renderElement(el, 100, 100, fonts)).rejects.toThrow(/Missing glyph/);
  });
});

describe("cards/ source", () => {
  const dir = path.join(process.cwd(), "cards");
  const files = readdirSync(dir).filter((f) => /\.(ts|tsx)$/.test(f));
  it("has no className and no hex literals", () => {
    for (const f of files) {
      const src = readFileSync(path.join(dir, f), "utf8");
      expect(src, f).not.toMatch(/className=/);
      expect(src, f).not.toMatch(/#[0-9a-fA-F]{3,6}\b/);
    }
  });
});
