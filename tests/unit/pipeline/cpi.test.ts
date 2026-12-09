import { describe, expect, it } from "vitest";
import { signals } from "@/config/signals.config";
import { scoreSignal } from "@/lib/score";
import { readFileSync } from "node:fs";
import { pipeline } from "@/config/pipeline";
import { cpiReading } from "@/scripts/readings/cpi";
import { parseObservations } from "@/scripts/readings/observations";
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

  it("fails when fewer than 3 year-over-year values can be computed", () => {
    expect(() => cpiReading(fixtureObs("CPIAUCSL").slice(-14), ctx)).toThrow(/3 year-over-year/);
  });

  it("with exactly 15 observations has no inputs20d", () => {
    const r = cpiReading(fixtureObs("CPIAUCSL").slice(-15), ctx);
    expect(r.inputs).toEqual({ yoy: 3.2, yoyPrev: 3.4, yoyPrev2: 3.6 });
    expect(r.inputs20d).toBeNull();
  });

  it("an old missing month the reading does not need is ignored", () => {
    const obs = fixtureObs("CPIAUCSL").filter((o) => o.date !== "2025-01-01");
    const r = cpiReading(obs, ctx);
    expect(r.inputs).toEqual({ yoy: 3.2, yoyPrev: 3.4, yoyPrev2: 3.6 });
    expect(r.asOf).toBe("2026-10-01");
  });

  it("still computes when FRED carries '.' for Oct 2025 (BLS never published it)", () => {
    const body = JSON.parse(readFileSync("tests/fixtures/sources/CPIAUCSL-missing-2025-10.json", "utf8"));
    const parsed = parseObservations(body, pipeline.fred.series.CPIAUCSL.range);
    if (parsed.status !== "ok") throw new Error("fixture should parse");
    const r = cpiReading(parsed.observations, ctx);
    // Oct 2026 has no year-ago print, so the latest computable YoY is Sep 2026 (311.751 / 301.5 - 1 = 3.4%).
    expect(r.value).toBe(3.4);
    expect(r.asOf).toBe("2026-09-01");
    expect(r.inputs).toEqual({ yoy: 3.4, yoyPrev: 3.6, yoyPrev2: 3.8 });
    expect(r.inputs20d).toEqual({ yoy: 3.6, yoyPrev: 3.8, yoyPrev2: 4 });
    expect(r.value20d).toBe(3.6);
    expect(r.spark).toEqual([1.6, 4, 3.8, 3.6, 3.4]); // May 2026: 303.2 / 298.4 - 1 = 1.6%
  });
});
