import { describe, expect, it } from "vitest";
import { ageWellModel, ogModel, receiptModel } from "@/cards/model";
import { cards } from "@/config/cards";
import { site } from "@/config/site";
import type { Latest } from "@/lib/schema";
import { configs, dec8, humanFeatured, longConfigs, longLabels, noFlip, staleBoard } from "./fixtures";

const max = cards.maxLen;

function allStrings(v: unknown): string[] {
  if (typeof v === "string") return [v];
  if (Array.isArray(v)) return v.flatMap(allStrings);
  if (v && typeof v === "object") return Object.values(v).flatMap(allStrings);
  return [];
}

describe("ogModel", () => {
  const m = ogModel(dec8, configs);
  it("carries the Dec 8 board", () => {
    expect(m.index).toBe(46);
    expect(m.zoneName).toBe("47 Tabs Open");
    expect(m.markerPct).toBe(46);
    expect(m.meterTitle).toBe("PATIENCE-O-METER™ · DEC 8, 2026");
    expect(m.post.name).toBe("Gas Station Economist");
    expect(m.post.parodyLabel).toBe("Overheard on Facebook · parody");
    expect(m.stamp).toBe("pending");
    expect(m.pose).toBe("tabs-open");
    expect(m.domain).toBe("the-naive-index.pages.dev");
    expect(m.disclaimer).toContain("Not financial advice");
    expect(m.fredNotice).toContain("FRED");
  });
  it("clips long strings", () => {
    const long = ogModel(dec8, longConfigs(max));
    expect([...long.post.name].length).toBeLessThanOrEqual(max.postName);
    expect([...long.post.text].length).toBeLessThanOrEqual(max.postText);
  });
});

describe("ageWellModel", () => {
  it("Dec 8: the CPI receipt (no scored flip, largest |score|)", () => {
    const m = ageWellModel(dec8, configs);
    expect(m.title).toBe("Did this post age well?");
    expect(m.post.name).toBe("Gas Station Economist");
    expect(m.post.parodyLabel).toBe("Overheard on Facebook · parody");
    expect(m.label).toBe("CPI");
    expect(m.reading).toEqual({ kind: "value", display: "4.1%", spark: [3.7, 3.8, 3.9, 4, 4.1], asOf: "2026-10-01", stale: false });
    expect(m.needed).toBe("UNDER 3% AND FALLING");
    expect(m.readsAs).toBe("PENDING");
    expect(m.source).toBe("SRC: FRED CPIAUCSL");
    expect(m.stamp).toBe("pending");
    expect(m.timestamp).toBe("DEC 8 2026 · 2:00 PM ET");
  });
  it("no flip: the largest |score| signal", () => {
    const m = ageWellModel(noFlip, configs);
    expect(m.label).toBeTruthy();
  });
  it("human-read featured signal: note and read line, no sparkline", () => {
    const m = ageWellModel(humanFeatured, configs);
    expect(m.reading.kind).toBe("human");
    if (m.reading.kind === "human") {
      expect(m.reading.readLine).toBe("READ BY A HUMAN · Dec 7");
      expect([...m.reading.note].length).toBeLessThanOrEqual(max.note);
    }
  });
  it("stale value is flagged with the date", () => {
    const m = ageWellModel(staleBoard, configs);
    expect(m.reading.kind === "value" && m.reading.stale).toBe(true);
    expect(allStrings(m).some((s) => s === "STALE · Oct 1")).toBe(true);
  });
  it("clips long labels", () => {
    const m = ageWellModel(longLabels, longConfigs(max));
    expect([...m.label].length).toBeLessThanOrEqual(max.label);
    expect([...m.post.text].length).toBeLessThanOrEqual(max.postText);
  });
  it("throws when nothing can be featured", () => {
    const b = JSON.parse(JSON.stringify(dec8)) as Latest;
    for (const s of b.signals) s.score = null;
    expect(() => ageWellModel(b, configs)).toThrow(/No featured signal/);
  });
});

describe("receiptModel", () => {
  const m = receiptModel(dec8, configs);
  it("lists 12 lines in board order with marks", () => {
    expect(m.lines).toHaveLength(12);
    const by = (label: string) => m.lines.find((l) => l.label === label)!;
    expect(by("10Y yield").word).toBe("NEUTRAL"); // context only under v2
    expect(by("10Y inflation expectations").word).toBe("BULL");
    expect(by("Brent oil").word).toBe("IMPROVING");
    expect(by("CPI").word).toBe("PENDING");
    expect(by("SPY higher lows").suffix).toBe("(human-read)");
    expect(m.lines[0].label).toBe("Fed path");
  });
  it("totals", () => {
    expect(m.counts).toEqual({ bullish: 2, improving: 3, pending: 2, bearish: 2, neutral: 1 });
    expect(m.total).toBe(46);
    expect(m.zoneName).toBe("47 Tabs Open");
    expect(m.cashier).toBe("CASHIER: SOME GUY ON X");
    expect(m.timestamp).toBe("DEC 8 2026 · 2:00 PM ET");
    expect(m.noRefunds).toBe("NO REFUNDS. NOT FINANCIAL ADVICE.");
  });
  it("marks a never-read signal and a stale one", () => {
    const b = JSON.parse(JSON.stringify(dec8)) as Latest;
    const h = b.signals.find((s) => s.id === "hySpread")!;
    h.score = null;
    h.asOf = null;
    const r = receiptModel(b, configs);
    const hy = r.lines.find((l) => l.label === "HY credit spreads")!;
    expect(hy.suffix).toBe("not read yet");
    expect(hy.word).toBe(site.evidence.unreadStamp);
    expect(hy.word).not.toBe("NEUTRAL");
    const s = receiptModel(staleBoard, configs);
    expect(s.lines.find((l) => l.label === "CPI")!.suffix).toBe("(stale)");
  });
  it("clips labels and folds overflow into +N more", () => {
    const long = receiptModel(dec8, longConfigs(max));
    for (const l of long.lines) expect([...l.label].length).toBeLessThanOrEqual(max.label);
    const b = JSON.parse(JSON.stringify(dec8)) as Latest;
    b.signals.push(JSON.parse(JSON.stringify(b.signals[0])), JSON.parse(JSON.stringify(b.signals[1])));
    const r = receiptModel(b, configs);
    expect(r.lines).toHaveLength(12);
    expect(r.lines[11].label).toBe("+3 more");
  });
  it("is deterministic and snapshot-stable", () => {
    expect(receiptModel(dec8, configs)).toEqual(receiptModel(dec8, configs));
    expect(m.lines.map((l) => `${l.label} ${l.word} ${l.suffix}`.trim())).toMatchInlineSnapshot(`
      [
        "Fed path PENDING",
        "CPI PENDING",
        "10Y yield NEUTRAL",
        "10Y inflation expectations BULL",
        "Real yield BEAR",
        "Brent oil IMPROVING",
        "SPY higher lows BULL (human-read)",
        "AI trade BEAR (human-read)",
        "HY credit spreads IMPROVING (human-read)",
        "Jobs IMPROVING",
        "Fed decision PENDING",
        "CPI release PENDING",
      ]
    `);
  });
});
