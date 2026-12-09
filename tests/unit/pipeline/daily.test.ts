import { describe, expect, it } from "vitest";
import { dailyReading } from "@/scripts/readings/daily";
import { ctx, fixtureObs } from "./helpers";

describe("dailyReading", () => {
  it("yield10: latest valid value, 20 trading days earlier across Thanksgiving, 5-point spark", () => {
    expect(dailyReading("yield10", fixtureObs("DGS10"), ctx)).toEqual({
      value: 5,
      value20d: 4.6,
      display: "5.00%",
      note: "20 days ago: 4.60%",
      asOf: "2026-12-08",
      spark: [4.6, 4.7, 4.8, 4.9, 5],
    });
  });

  it("breakeven10 and realYield use their own series", () => {
    const b = dailyReading("breakeven10", fixtureObs("T10YIE"), ctx);
    expect([b.value, b.value20d, b.spark]).toEqual([2.3, 2.1, [2.1, 2.15, 2.2, 2.25, 2.3]]);
    const r = dailyReading("realYield", fixtureObs("DFII10"), ctx);
    expect([r.value, r.value20d, r.spark]).toEqual([2.7, 2.5, [2.5, 2.55, 2.6, 2.65, 2.7]]);
  });

  it("brent keeps its own (lagging) date and formats dollars", () => {
    expect(dailyReading("brent", fixtureObs("DCOILBRENTEU"), ctx)).toEqual({
      value: 88.5,
      value20d: 78.5,
      display: "$88.50",
      note: "20 days ago: $78.50",
      asOf: "2026-12-03",
      spark: [78.5, 81, 83.5, 86, 88.5],
    });
  });

  it("takes the last observation on or before the shifted date when that day is missing", () => {
    // 2026-11-20 is "." in DGS10 and 2026-11-26 is a holiday: build a series that skips both.
    const obs = fixtureObs("DGS10").filter((o) => o.date !== "2026-12-01");
    const r = dailyReading("yield10", obs, ctx);
    expect(r.spark[3]).toBe(4.88); // the -5 day (12-01) is missing, so 11-30 counts: 5.00 - 6 * 0.02
  });

  it("returns a null 20-day value and a shorter spark when the history is short", () => {
    const obs = fixtureObs("DGS10").slice(-5);
    const r = dailyReading("yield10", obs, ctx);
    expect(r.value20d).toBeNull();
    expect(r.spark).toEqual([5]);
    expect(r.note).toBe("20 days ago: n/a");
  });

  it("uses a true minus sign for a negative value", () => {
    const obs = [{ date: "2026-12-08", value: -0.2 }];
    expect(dailyReading("breakeven10", obs, ctx).display).toBe("−0.20%");
  });
});
