import { describe, expect, it } from "vitest";
import { shareMetadata, shareMetadataFor } from "@/app/share-meta";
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
  it("builds the URL from site.url", () => {
    expect(JSON.stringify(meta)).toContain(site.url);
  });
  it("the exported constant is the board's metadata", () => {
    expect(JSON.stringify(shareMetadata)).toContain("/cards/og.png?v=");
  });
});
