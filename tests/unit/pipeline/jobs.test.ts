import { describe, expect, it } from "vitest";
import { jobsReading } from "@/scripts/readings/jobs";
import { ctx, fixtureObs } from "./helpers";

describe("jobsReading", () => {
  it("value is the 3-month average of the month-over-month changes, hand-computed", () => {
    const r = jobsReading(fixtureObs("PAYEMS"), ctx);
    // Changes ... 70, 60, 50 (thousands): (50 + 60 + 70) / 3 = 60
    expect(r.value).toBe(60);
    expect(r.asOf).toBe("2026-10-01");
    expect(r.display).toBe("+60k/mo");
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
    expect(r.display).toBe("−11k/mo");
  });

  it("fails with fewer than 4 observations", () => {
    expect(() => jobsReading(fixtureObs("PAYEMS").slice(-3), ctx)).toThrow(/4/);
  });
});
