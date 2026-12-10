import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { pipeline } from "@/config/pipeline";
import { jobsReading } from "@/scripts/readings/jobs";
import { parseObservations } from "@/scripts/readings/observations";
import { ctx, fixtureObs } from "./helpers";

describe("jobsReading", () => {
  it("value is the 3-month average of the month-over-month changes, hand-computed", () => {
    const r = jobsReading(fixtureObs("PAYEMS"), ctx);
    // Changes ... 70, 60, 50 (thousands): (50 + 60 + 70) / 3 = 60
    expect(r.value).toBe(60);
    expect(r.asOf).toBe("2026-10-01");
    expect(r.display).toBe("+60k/mo · 3-mo avg");
    expect(r.note).toBe("Next report Dec 10, 8:30am");
  });

  it("value20d is the previous average and spark holds the last 5", () => {
    const r = jobsReading(fixtureObs("PAYEMS"), ctx);
    expect(r.value20d).toBe(70); // (60 + 70 + 80) / 3
    expect(r.spark).toEqual([100, 90, 80, 70, 60]);
  });

  it("rounds to an integer and signs a negative average with a true minus", () => {
    const obs = [100_000, 100_010, 100_005, 99_990, 99_978].map((value, i) => ({ date: `2026-0${i + 1}-01`, value }));
    const r = jobsReading(obs, ctx);
    // Changes 10, -5, -15, -12: (-5 - 15 - 12) / 3 = -10.67, so -11
    expect(r.value).toBe(-11);
    expect(r.display).toBe("−11k/mo · 3-mo avg");
  });

  it("fails with fewer than 4 observations", () => {
    expect(() => jobsReading(fixtureObs("PAYEMS").slice(-3), ctx)).toThrow(/4/);
  });

  it("throws on a missing month inside the last 3-month window, so the cache is used", () => {
    const body = JSON.parse(readFileSync("tests/fixtures/sources/PAYEMS-gap.json", "utf8")); // 2026-08 removed
    const parsed = parseObservations(body, pipeline.fred.series.PAYEMS.range);
    if (parsed.status !== "ok") throw new Error("fixture should parse");
    expect(() => jobsReading(parsed.observations, ctx)).toThrow(/missing month/);
  });

  it("never pairs months across an older gap: only the contiguous recent months count", () => {
    const obs = fixtureObs("PAYEMS").filter((o) => o.date !== "2026-03-01");
    const r = jobsReading(obs, ctx);
    expect(r.value).toBe(60);
    expect(r.value20d).toBe(70);
    // Contiguous from 2026-04: averages end at Jul (90), Aug (80), Sep (70), Oct (60)
    expect(r.spark).toEqual([90, 80, 70, 60]);
  });
});
