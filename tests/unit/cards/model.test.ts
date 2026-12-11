import { describe, expect, it } from "vitest";
import {
  cardSpecs,
  clip,
  etDate,
  linkedInUrl,
  receiptBarcode,
  receiptNumber,
  shareText,
  shareUrl,
  xIntentUrl,
} from "@/cards/model";
import { dec8, longLabels } from "./fixtures";

describe("clip", () => {
  it("leaves short text alone", () => {
    expect(clip("abc", 5)).toBe("abc");
    expect(clip("abcde", 5)).toBe("abcde");
  });
  it("cuts to max code points ending with an ellipsis", () => {
    const out = clip("abcdefgh", 5);
    expect(out).toBe("abcd…");
    expect([...out]).toHaveLength(5);
  });
  it("never splits a surrogate pair", () => {
    const out = clip("😀😀😀😀😀😀", 4);
    expect([...out]).toHaveLength(4);
    expect(out.endsWith("…")).toBe(true);
    expect(out).not.toMatch(/[\ud800-\udbff](?![\udc00-\udfff])/);
  });
});

describe("share helpers (Dec 8)", () => {
  it("etDate is the New York date of asOf", () => {
    expect(etDate(dec8.asOf)).toBe("2026-12-08");
  });
  it("etDate rolls over at midnight ET, not UTC (EST)", () => {
    expect(etDate("2026-12-09T04:59:00Z")).toBe("2026-12-08"); // 23:59 EST
    expect(etDate("2026-12-09T05:01:00Z")).toBe("2026-12-09"); // 00:01 EST
  });
  it("etDate follows daylight time in summer (EDT)", () => {
    expect(etDate("2026-07-09T03:59:00Z")).toBe("2026-07-08"); // 23:59 EDT
    expect(etDate("2026-07-09T04:01:00Z")).toBe("2026-07-09"); // 00:01 EDT
    expect(etDate("2026-07-08T16:00:00-04:00")).toBe("2026-07-08");
  });
  it("shareText is the PRD text with no @", () => {
    expect(shareText(dec8)).toBe("Today's market vibe: 46 — 47 Tabs Open. 2 bullish, 2 bearish. the-naive-index.pages.dev");
    expect(shareText(longLabels)).not.toContain("@");
  });
  it("xIntentUrl carries only text", () => {
    const u = xIntentUrl(shareText(dec8));
    expect(u.startsWith("https://x.com/intent/post?text=")).toBe(true);
    expect(u).not.toContain("url=");
    expect(decodeURIComponent(u.split("text=")[1])).toBe(shareText(dec8));
  });
  it("shareUrl adds the day marker; LinkedIn encodes it", () => {
    expect(shareUrl(dec8)).toBe("https://the-naive-index.pages.dev/?d=2026-12-08");
    expect(linkedInUrl(dec8)).toBe(
      `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent("https://the-naive-index.pages.dev/?d=2026-12-08")}`,
    );
  });
  it("cardSpecs fills href, download name and alt", () => {
    const specs = cardSpecs(dec8);
    expect(specs.map((s) => s.id)).toEqual(["og", "age-well", "receipt"]);
    expect(specs[0].href).toBe("/cards/og.png?v=2026-12-08");
    expect(specs[0].downloadName).toBe("naive-index-og-2026-12-08.png");
    expect(specs[0].alt).toBe("Patience-o-Meter 46, 47 Tabs Open, 2 bullish, 2 bearish");
    expect(specs[1].alt).toContain("Gas Station Economist");
  });
});

describe("receipt hash helpers", () => {
  it("are stable for the same input and differ for another", () => {
    expect(receiptNumber("2026-12-08T19:00:00Z", 45)).toBe(receiptNumber("2026-12-08T19:00:00Z", 45));
    expect(receiptNumber("2026-12-08T19:00:00Z", 45)).not.toBe(receiptNumber("2026-12-08T19:00:00Z", 46));
    expect(receiptBarcode("2026-12-08T19:00:00Z", 45)).toEqual(receiptBarcode("2026-12-08T19:00:00Z", 45));
    expect(receiptBarcode("2026-12-08T19:00:00Z", 45)).not.toEqual(receiptBarcode("2026-12-09T19:00:00Z", 45));
  });
});
