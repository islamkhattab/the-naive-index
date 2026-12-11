/** What each card says (SC-002, AS-1.1, AS-3.1, AS-4.1) and the guardrails on every fixture (principle 7). */
import { describe, expect, it } from "vitest";
import { AgeWellCard } from "@/cards/AgeWellCard";
import { OgCard } from "@/cards/OgCard";
import { ReceiptCard } from "@/cards/ReceiptCard";
import { ageWellModel, ogModel, receiptModel, shareText } from "@/cards/model";
import { collectText } from "@/cards/text";
import { cards } from "@/config/cards";
import { site } from "@/config/site";
import { fill } from "@/lib/hero";
import { configs, dec8, humanFeatured, longConfigs, longLabels, noFlip, staleBoard } from "./fixtures";

const og = collectText(OgCard({ m: ogModel(dec8, configs) }));
const age = collectText(AgeWellCard({ m: ageWellModel(dec8, configs) }));
const receipt = collectText(ReceiptCard({ m: receiptModel(dec8, configs) }));

describe("OG card text (AS-1.1)", () => {
  it.each(["47 Tabs Open", "Overheard on Facebook · parody", "me, today", site.tagline, site.disclaimer, site.fredNoticeShort, "Gas Station Economist"])(
    "contains %s",
    (t) => expect(og).toContain(t),
  );
  it("carries the domain", () => expect(og.join(" ").toLowerCase()).toContain(site.domainLabel));
  it("shows the index as its own element and the stamp once", () => {
    expect(og.filter((t) => t === "46")).toHaveLength(1);
    expect(og.filter((t) => t === "PENDING")).toHaveLength(1);
  });
  it("puts the brand and domain on the caution tape from config", () => {
    expect(og).toContain(fill(cards.copy.domainStrip, { domain: site.domainLabel.toUpperCase() }));
    expect(og).toContain(`${site.name.toUpperCase()} · ${site.domainLabel.toUpperCase()}`);
  });
});

describe("age-well card text (AS-3.1)", () => {
  it.each(["Did this post age well?".toUpperCase(), "Overheard on Facebook · parody", "4.1%", "NEEDED", "READS AS", "SRC: FRED CPIAUCSL", site.disclaimer, site.fredNoticeShort])(
    "contains %s",
    (t) => expect(age).toContain(t),
  );
  it("carries the domain", () => expect(age.join(" ").toLowerCase()).toContain(site.domainLabel));
  it("says PENDING twice (v2: no scored flip, so the featured card is cpi): the reading and the stamp", () => {
    expect(age.filter((t) => t === "PENDING")).toHaveLength(2);
  });
});

describe("receipt card text (AS-4.1)", () => {
  it.each(["Today's market, itemized".toUpperCase(), "TOTAL VIBE", "47 Tabs Open", "CASHIER: SOME GUY ON X", "DEC 8 2026 · 2:00 PM ET", "NO REFUNDS. NOT FINANCIAL ADVICE.", site.disclaimer, site.fredNoticeShort])(
    "contains %s",
    (t) => expect(receipt).toContain(t),
  );
  it("lists 12 items and the counts", () => {
    expect(receipt.filter((t) => ["BULL", "BEAR", "IMPROVING", "PENDING", "NEUTRAL"].includes(t)).length).toBeGreaterThanOrEqual(12);
    expect(receipt).toContain(fill(cards.copy.countsLeft, { bullish: 2, improving: 3 }));
    expect(receipt).toContain(fill(cards.copy.countsRight, { pending: 2, bearish: 2 }));
    expect(receipt).toContain("BULL 2 · IMPROVING 3");
    expect(receipt).toContain("PENDING 2 · BEAR 2");
    expect(receipt.join(" ").toLowerCase()).toContain(site.domainLabel);
  });
});

describe("guardrails on every fixture (T032)", () => {
  const sets = [
    ["dec8", dec8, configs],
    ["noFlip", noFlip, configs],
    ["humanFeatured", humanFeatured, configs],
    ["staleBoard", staleBoard, configs],
    ["longLabels", longLabels, longConfigs(cards.maxLen)],
  ] as const;
  it.each(sets)("%s: disclaimer and domain on every card, no @", (_n, board, cfg) => {
    const texts = [
      collectText(OgCard({ m: ogModel(board, cfg) })),
      collectText(AgeWellCard({ m: ageWellModel(board, cfg) })),
      collectText(ReceiptCard({ m: receiptModel(board, cfg) })),
    ];
    for (const t of texts) {
      const joined = t.join(" ");
      expect(t).toContain(site.disclaimer);
      expect(joined.toLowerCase()).toContain(site.domainLabel);
      expect(joined).not.toContain("@");
    }
    expect(shareText(board)).not.toContain("@");
  });
});
