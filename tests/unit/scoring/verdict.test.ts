import { describe, expect, it } from "vitest";
import { scoring } from "@/config/scoring";
import type { Counts, Status } from "@/lib/schema";
import type { CalendarEvent } from "@/lib/status";
import { countStatuses, reasonFor, verdictFor } from "@/lib/verdict";

const L = scoring.verdict.labels;
const counts = (bullish: number, improving: number, pending: number, bearish: number, neutral = 0): Counts => ({
  bullish, improving, pending, bearish, neutral,
});
const v = (index: number, c: Counts, trend20d: number | null) => verdictFor({ index, counts: c, trend20d }, scoring.verdict);

describe("countStatuses", () => {
  it("tallies each status", () => {
    const s: Status[] = ["bullish", "bullish", "improving", "pending", "bearish", "neutral", "neutral"];
    expect(countStatuses(s)).toEqual({ bullish: 2, improving: 1, pending: 1, bearish: 1, neutral: 2 });
    expect(countStatuses([])).toEqual({ bullish: 0, improving: 0, pending: 0, bearish: 0, neutral: 0 });
  });
});

describe("verdictFor: first match wins (PRD §6)", () => {
  it("Euphoria at index ≥ 80, before anything else", () => {
    expect(v(80, counts(0, 0, 0, 0), null)).toBe(L.euphoria);
    expect(v(85, counts(5, 0, 0, 0), 3)).toBe(L.euphoria);
    expect(v(79, counts(0, 0, 0, 0), null)).not.toBe(L.euphoria);
  });
  it("Bull confirmed: bullish ≥ 4 and a positive 20d trend", () => {
    expect(v(70, counts(4, 0, 0, 0), 1)).toBe(L.confirmed);
  });
  it("a null or flat trend never confirms", () => {
    expect(v(70, counts(5, 0, 0, 0), null)).toBe(L.leaning);
    expect(v(70, counts(4, 0, 0, 0), 0)).toBe(L.leaning);
    expect(v(70, counts(4, 0, 0, 0), -3)).toBe(L.leaning);
  });
  it("Leaning bull at bullish ≥ 3", () => {
    expect(v(60, counts(3, 0, 0, 0), null)).toBe(L.leaning);
    expect(v(60, counts(2, 0, 0, 0), null)).not.toBe(L.leaning);
  });
  it("Leaning bull-moderate when bullish + improving ≥ bearish + 1 (the Dec 8 board)", () => {
    expect(v(45, counts(2, 3, 2, 3), 6)).toBe(L.moderate);
    expect(v(45, counts(1, 1, 0, 1), null)).toBe(L.moderate);
    expect(v(45, counts(1, 0, 0, 1), null)).toBe(L.mixed);
  });
  it("Bear in charge at bearish ≥ 5 or index < 20", () => {
    expect(v(30, counts(0, 0, 0, 5), null)).toBe(L.bear);
    expect(v(19, counts(0, 0, 0, 0), null)).toBe(L.bear);
    expect(v(20, counts(0, 0, 0, 0), null)).toBe(L.mixed);
  });
  // TA10: rows whose order matters, where a later row would also match
  it("Euphoria beats every other row, even a bear-looking count", () => {
    expect(v(80, counts(0, 0, 0, 5), null)).toBe(L.euphoria);
  });
  it("Bull confirmed beats Bear in charge", () => {
    expect(v(70, counts(4, 0, 0, 5), 1)).toBe(L.confirmed); // bearish ≥ 5 also holds
    expect(v(10, counts(4, 0, 0, 1), 1)).toBe(L.confirmed); // index < 20 also holds
  });
  it("Leaning bull beats Bear in charge", () => {
    expect(v(70, counts(3, 0, 0, 5), null)).toBe(L.leaning);
    expect(v(10, counts(3, 0, 0, 0), null)).toBe(L.leaning);
  });
  it("Leaning bull-moderate beats Bear in charge", () => {
    expect(v(70, counts(1, 5, 0, 5), null)).toBe(L.moderate); // 6 ≥ 5 + 1, and bearish ≥ 5
    expect(v(10, counts(1, 1, 0, 1), null)).toBe(L.moderate); // index < 20 too
    expect(v(70, counts(1, 4, 0, 5), null)).toBe(L.bear); // 5 < 6, so the bear row is reached
  });
  it("Bull confirmed needs the trend; without it Leaning bull takes the row", () => {
    expect(v(70, counts(4, 0, 0, 5), 0)).toBe(L.leaning);
  });
  it("Mixed otherwise", () => {
    expect(v(50, counts(0, 0, 0, 0, 10), null)).toBe(L.mixed);
  });
});

describe("reasonFor", () => {
  const fomc: CalendarEvent = { id: "fomc", at: "2026-12-09T19:00:00Z", tier: 1 };
  const cpi: CalendarEvent = { id: "cpi", at: "2026-12-10T13:30:00Z", tier: 1 };

  it("names the dates and how many signals can flip", () => {
    expect(reasonFor({ windowEvents: [fomc, cpi], pendingCount: 2 }, scoring)).toBe(
      "Confirms at 3–4 bullish; Dec 9 and 10 can flip two.",
    );
  });
  it("handles a single event", () => {
    expect(reasonFor({ windowEvents: [fomc], pendingCount: 1 }, scoring)).toBe(
      "Confirms at 3–4 bullish; Dec 9 can flip one.",
    );
  });
  it("uses the no-event copy when nothing is in the window", () => {
    expect(reasonFor({ windowEvents: [], pendingCount: 0 }, scoring)).toBe(
      "Confirms at 3–4 bullish; no big event in the next 48h.",
    );
    expect(scoring.verdict.reason.noEvents).toContain("{hours}");
  });
});
