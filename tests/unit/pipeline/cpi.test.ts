import { describe, expect, it } from "vitest";
import { signals } from "@/config/signals.config";
import { scoreSignal } from "@/lib/score";
import { cpiReading } from "@/scripts/readings/cpi";
import { ctx, fixtureObs } from "./helpers";

describe("cpiReading", () => {
  it("yoy of the latest print, hand-computed from the fixture", () => {
    const r = cpiReading(fixtureObs("CPIAUCSL"), ctx);
    // 311.664 / 302.000 - 1 = 3.2% (see tests/fixtures/sources/README.md)
    expect(r.value).toBe(3.2);
    expect(r.asOf).toBe("2026-10-01");
    expect(r.display).toBe("3.2%");
    expect(r.note).toBe("Next print Dec 10, 8:30am");
  });

  it("has the last 3 prints as inputs and one print back as inputs20d", () => {
    const r = cpiReading(fixtureObs("CPIAUCSL"), ctx);
    expect(r.inputs).toEqual({ yoy: 3.2, yoyPrev: 3.4, yoyPrev2: 3.6 });
    expect(r.inputs20d).toEqual({ yoy: 3.4, yoyPrev: 3.6, yoyPrev2: 3.8 });
    expect(r.value20d).toBe(3.4);
    expect(r.spark).toEqual([4, 3.8, 3.6, 3.4, 3.2]);
  });

  it("satisfies the 001 falling rule for a falling series, and scores with the engine", () => {
    const r = cpiReading(fixtureObs("CPIAUCSL"), ctx);
    const inputs = r.inputs as { yoy: number; yoyPrev: number; yoyPrev2: number };
    expect(inputs.yoy).toBeLessThan(inputs.yoyPrev);
    expect(inputs.yoyPrev).toBeLessThan(inputs.yoyPrev2);
    const config = signals.find((s) => s.id === "cpi")!;
    expect(scoreSignal(config, inputs)).toBe(0); // 3.2% is falling but not under 3.0%
  });

  it("scores +1 when yoy is under 3% and falling for 2 prints", () => {
    // Sep 311.148 = 301.5 * 1.032 (3.2%), Oct 310.456 = 302 * 1.028 (2.8%): falling 3.6, 3.2, 2.8
    const set: Record<string, number> = { "2026-09-01": 311.148, "2026-10-01": 310.456 };
    const obs = fixtureObs("CPIAUCSL").map((o) => (set[o.date] ? { ...o, value: set[o.date] } : o));
    const r = cpiReading(obs, ctx);
    const config = signals.find((s) => s.id === "cpi")!;
    expect(r.inputs!.yoy).toBeLessThan(3);
    expect(scoreSignal(config, r.inputs!)).toBe(1);
  });

  it("fails with fewer than 15 observations", () => {
    expect(() => cpiReading(fixtureObs("CPIAUCSL").slice(-14), ctx)).toThrow(/15/);
  });

  it("with exactly 15 observations has no inputs20d", () => {
    const r = cpiReading(fixtureObs("CPIAUCSL").slice(-15), ctx);
    expect(r.inputs).toEqual({ yoy: 3.2, yoyPrev: 3.4, yoyPrev2: 3.6 });
    expect(r.inputs20d).toBeNull();
  });

  it("fails when the months are not contiguous", () => {
    const obs = fixtureObs("CPIAUCSL").filter((o) => o.date !== "2026-03-01");
    expect(() => cpiReading(obs, ctx)).toThrow(/contiguous/);
  });
});
