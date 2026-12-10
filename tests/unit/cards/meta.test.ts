import { describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { assertCardsBuilt, shareMetadata, shareMetadataFor } from "@/app/share-meta";
import { cardSpecs } from "@/cards/model";
import { site } from "@/config/site";
import { dec8 } from "./fixtures";

type Img = { url: string; width?: number; height?: number; alt?: string; type?: string };

describe("shareMetadataFor (AS-1.2)", () => {
  const meta = shareMetadataFor(dec8);
  const alt = cardSpecs(dec8)[0].alt;
  it("sets the absolute OG image with size, alt and type", () => {
    const img = (meta.openGraph!.images as Img[])[0];
    expect(img).toEqual({
      url: "https://the-naive-index.pages.dev/cards/og.png?v=2026-12-08",
      width: 1200,
      height: 630,
      alt,
      type: "image/png",
    });
  });
  it("mirrors it for Twitter with summary_large_image", () => {
    const tw = meta.twitter as { card: string; images: Img[] };
    expect(tw.card).toBe("summary_large_image");
    expect(tw.images[0].url).toBe("https://the-naive-index.pages.dev/cards/og.png?v=2026-12-08");
    expect(tw.images[0].alt).toBe(alt);
  });
  it("sets title, description, url, site name and type", () => {
    const og = meta.openGraph as Record<string, unknown>;
    expect(og.title).toBeTruthy();
    expect(og.description).toBeTruthy();
    expect(og.url).toBe(site.url);
    expect(og.siteName).toBe(site.name);
    expect(og.type).toBe("website");
  });
  it("uses metaDescription (at least 100 chars, for LinkedIn) for og and twitter, not the tagline", () => {
    expect(site.metaDescription.length).toBeGreaterThanOrEqual(100);
    expect(site.metaDescription).not.toBe(site.tagline);
    expect((meta.openGraph as Record<string, unknown>).description).toBe(site.metaDescription);
    expect((meta.twitter as Record<string, unknown>).description).toBe(site.metaDescription);
  });
  it("builds the URL from site.url", () => {
    expect(JSON.stringify(meta)).toContain(site.url);
  });
  it("the exported constant is the board's metadata", () => {
    expect(JSON.stringify(shareMetadata)).toContain("/cards/og.png?v=");
  });
});

describe("assertCardsBuilt (build-time guard)", () => {
  const dir = () => mkdtempSync(path.join(tmpdir(), "pub-"));
  it("passes when every card file exists", () => {
    const d = dir();
    for (const f of ["og.png", "age-well.png", "receipt.png"]) writeFileSync(path.join(d, f), "x");
    expect(() => assertCardsBuilt(d)).not.toThrow();
  });
  it("fails loudly, naming the missing files and the fix", () => {
    const d = dir();
    writeFileSync(path.join(d, "og.png"), "x");
    expect(() => assertCardsBuilt(d)).toThrow(/age-well\.png, receipt\.png[\s\S]*npm run cards/);
  });
  it("fails when the folder is missing", () => {
    expect(() => assertCardsBuilt(path.join(tmpdir(), "no-such-cards-dir"))).toThrow(/og\.png[\s\S]*npm run cards/);
  });
});
