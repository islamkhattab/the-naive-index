import { describe, expect, it } from "vitest";
import { HumanReadings } from "@/lib/schema";
import { mergeHuman, toHumanReading } from "@/scripts/readings/human-input";

const NOW = "2026-12-09T14:37:00Z";
const spy = {
  HUMAN_SIGNAL: "spy",
  HUMAN_SCORE: "1",
  HUMAN_TREND: "flat",
  HUMAN_NOTE: "Higher low held",
  HUMAN_LINK: "https://www.tradingview.com/symbols/AMEX-SPY/",
};

describe("toHumanReading", () => {
  it("returns null for none, empty or missing", () => {
    expect(toHumanReading({ HUMAN_SIGNAL: "none" }, NOW)).toBeNull();
    expect(toHumanReading({ HUMAN_SIGNAL: "" }, NOW)).toBeNull();
    expect(toHumanReading({}, NOW)).toBeNull();
  });

  it("builds a valid reading with readAt = now (US3-AS3)", () => {
    expect(toHumanReading(spy, NOW)).toEqual({
      signal: "spy",
      score: 1,
      trend: "flat",
      note: "Higher low held",
      link: "https://www.tradingview.com/symbols/AMEX-SPY/",
      readAt: NOW,
    });
  });

  it("rejects a non-https link", () => {
    expect(() => toHumanReading({ ...spy, HUMAN_LINK: "http://example.com/x" }, NOW)).toThrow(/link/);
  });

  it("rejects a note over 120 characters", () => {
    expect(() => toHumanReading({ ...spy, HUMAN_NOTE: "x".repeat(121) }, NOW)).toThrow(/note/);
  });

  it("rejects copied ICE figures in an hySpread note (US3-AS4)", () => {
    expect(() => toHumanReading({ ...spy, HUMAN_SIGNAL: "hySpread", HUMAN_NOTE: "Spread 3.1%" }, NOW)).toThrow(/chart/);
  });

  it("rejects a score outside -2..2 and an unknown signal", () => {
    expect(() => toHumanReading({ ...spy, HUMAN_SCORE: "3" }, NOW)).toThrow();
    expect(() => toHumanReading({ ...spy, HUMAN_SCORE: "abc" }, NOW)).toThrow();
    expect(() => toHumanReading({ ...spy, HUMAN_SIGNAL: "fedPath" }, NOW)).toThrow();
  });
});

describe("mergeHuman", () => {
  const existing = HumanReadings.parse({
    spy: null,
    aiTrade: { signal: "aiTrade", score: -1, trend: "away", note: "Lower highs", link: "https://example.com/a", readAt: "2026-12-01T15:00:00Z" },
    hySpread: { signal: "hySpread", score: 0, trend: "flat", note: "Spreads calm", link: "https://example.com/b", readAt: "2026-12-02T15:00:00Z" },
  });

  it("replaces one slot and leaves the others unchanged", () => {
    const reading = toHumanReading(spy, NOW)!;
    const merged = mergeHuman(existing, reading);
    expect(merged.spy).toEqual(reading);
    expect(merged.aiTrade).toEqual(existing.aiTrade);
    expect(merged.hySpread).toEqual(existing.hySpread);
  });

  it("returns the same readings when there is no new reading", () => {
    expect(mergeHuman(existing, null)).toEqual(existing);
  });
});
