import { describe, expect, it } from "vitest";
import { signals } from "@/config/signals.config";
import type { SignalConfig } from "@/lib/schema";
import { isImproving, pendingEvents, statusFor, type CalendarEvent } from "@/lib/status";

const byId = (id: string) => signals.find((s) => s.id === id) as SignalConfig;
const NOW = "2026-12-08T19:00:00Z";

describe("pendingEvents", () => {
  const ev = (id: CalendarEvent["id"], at: string, tier: 1 | 2 = 1): CalendarEvent => ({ id, at, tier });

  it("keeps a tier 1 event this signal depends on inside the window", () => {
    const e = ev("fomc", "2026-12-09T19:00:00Z");
    expect(pendingEvents(["fomc"], [e], NOW, 48)).toEqual([e]);
  });
  it("ignores tier 2 events", () => {
    expect(pendingEvents(["fomc"], [ev("fomc", "2026-12-09T19:00:00Z", 2)], NOW, 48)).toEqual([]);
  });
  it("includes an event exactly 48 h away", () => {
    const e = ev("fomc", "2026-12-10T19:00:00Z");
    expect(pendingEvents(["fomc"], [e], NOW, 48)).toEqual([e]);
  });
  it("ignores past events and events beyond the window", () => {
    expect(pendingEvents(["fomc"], [ev("fomc", "2026-12-08T18:00:00Z")], NOW, 48)).toEqual([]);
    expect(pendingEvents(["fomc"], [ev("fomc", "2026-12-10T19:00:01Z")], NOW, 48)).toEqual([]);
  });
  it("ignores events the signal does not depend on", () => {
    expect(pendingEvents(["cpi"], [ev("fomc", "2026-12-09T19:00:00Z")], NOW, 48)).toEqual([]);
    expect(pendingEvents([], [ev("fomc", "2026-12-09T19:00:00Z")], NOW, 48)).toEqual([]);
  });
});

describe("statusFor: first match wins (PRD §6)", () => {
  it("Pending beats everything", () => {
    expect(statusFor({ score: 2, pending: true, improving: false })).toBe("pending");
    expect(statusFor({ score: -2, pending: true, improving: false })).toBe("pending");
    expect(statusFor({ score: null, pending: true, improving: false })).toBe("pending");
  });
  it("Bullish for score ≥ +1, Bearish for ≤ −1", () => {
    expect(statusFor({ score: 1, pending: false, improving: true })).toBe("bullish");
    expect(statusFor({ score: 2, pending: false, improving: false })).toBe("bullish");
    expect(statusFor({ score: -1, pending: false, improving: true })).toBe("bearish");
    expect(statusFor({ score: -2, pending: false, improving: false })).toBe("bearish");
  });
  it("Improving at score 0, else Neutral", () => {
    expect(statusFor({ score: 0, pending: false, improving: true })).toBe("improving");
    expect(statusFor({ score: 0, pending: false, improving: false })).toBe("neutral");
  });
  it("a null score is Neutral outside the window", () => {
    expect(statusFor({ score: null, pending: false, improving: false })).toBe("neutral");
  });
});

describe("isImproving", () => {
  const base = { score: 0, score20d: 0 as number | null };

  it("is true when the score rose over 20 days", () => {
    expect(isImproving({ config: byId("yield10"), score: 0, score20d: -1, value: 4.9, value20d: 4.95 })).toBe(true);
  });
  it("is true when it moved toward the bull region by at least minMove", () => {
    // brent: 96 → 91 is 5 closer, minMove 1
    expect(isImproving({ config: byId("brent"), ...base, value: 91, value20d: 96 })).toBe(true);
    // yield10 minMove 0.05: 4.85 → 4.80 is exactly 0.05
    expect(isImproving({ config: byId("yield10"), ...base, value: 4.8, value20d: 4.85 })).toBe(true);
  });
  it("is false when it moved toward by less than minMove", () => {
    expect(isImproving({ config: byId("yield10"), ...base, value: 4.8, value20d: 4.84 })).toBe(false);
  });
  it("is false when it moved away", () => {
    expect(isImproving({ config: byId("brent"), ...base, value: 96, value20d: 91 })).toBe(false);
  });
  it("is false with no value 20 days ago", () => {
    expect(isImproving({ config: byId("brent"), ...base, value: 91, value20d: null })).toBe(false);
  });
  it("measures breakeven10 to the two-sided [2.0, 2.3] range", () => {
    // 2.6 → 2.5 is 0.1 closer to 2.3
    expect(isImproving({ config: byId("breakeven10"), ...base, value: 2.5, value20d: 2.6 })).toBe(true);
    // 1.8 → 1.9 is 0.1 closer to 2.0
    expect(isImproving({ config: byId("breakeven10"), ...base, value: 1.9, value20d: 1.8 })).toBe(true);
    // 2.5 → 2.6 away
    expect(isImproving({ config: byId("breakeven10"), ...base, value: 2.6, value20d: 2.5 })).toBe(false);
  });
  it("jobs (context): distance to the target shrank by minMove (15k)", () => {
    expect(isImproving({ config: byId("jobs"), score: 0, score20d: null, value: -6, value20d: -31 })).toBe(true);
    expect(isImproving({ config: byId("jobs"), score: 0, score20d: null, value: -6, value20d: -16 })).toBe(false);
  });
  it("human: only a trend toward bullish", () => {
    const spy = byId("spy");
    expect(isImproving({ config: spy, score: 0, score20d: null, value: null, value20d: null, trend: "toward" })).toBe(true);
    expect(isImproving({ config: spy, score: 0, score20d: null, value: null, value20d: null, trend: "flat" })).toBe(false);
    expect(isImproving({ config: spy, score: 0, score20d: null, value: null, value20d: null, trend: "away" })).toBe(false);
    expect(isImproving({ config: spy, score: 0, score20d: null, value: null, value20d: null })).toBe(false);
  });
});
