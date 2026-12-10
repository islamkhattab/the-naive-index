import { describe, expect, it } from "vitest";
import { pipeline } from "@/config/pipeline";
import { fedPathReading, labelFor } from "@/scripts/readings/fed-path";
import { ctx, fixtureObs } from "./helpers";

describe("fedPathReading", () => {
  it("hikes = (DGS2 - DFEDTARU) / 0.25 with DFEDTARU on or before the DGS2 date", () => {
    const r = fedPathReading(fixtureObs("DGS2"), fixtureObs("DFEDTARU"), ctx);
    expect(r.value).toBe(2.4); // DFEDTARU ends 12-07, DGS2 12-08
    expect(r.asOf).toBe("2026-12-08");
  });

  it("has the 20-day value and the spark at -20, -15, -10, -5 and 0", () => {
    const r = fedPathReading(fixtureObs("DGS2"), fixtureObs("DFEDTARU"), ctx);
    expect(r.value20d).toBe(1.6);
    expect(r.spark).toEqual([1.6, 1.8, 2, 2.2, 2.4]);
  });

  it("takes the display and note from the config label table", () => {
    const r = fedPathReading(fixtureObs("DGS2"), fixtureObs("DFEDTARU"), ctx);
    expect(r.display).toBe("2.4 hikes priced");
    expect(r.note).toBe("20 days ago: 1.6 hikes priced");
  });

  it("uses the policy rate in force on an earlier date", () => {
    const target = fixtureObs("DFEDTARU").map((o) => (o.date >= "2026-12-01" ? { ...o, value: 4.25 } : o));
    const r = fedPathReading(fixtureObs("DGS2"), target, ctx);
    expect(r.value).toBe(1.4); // (4.60 - 4.25) / 0.25
    expect(r.value20d).toBe(1.6); // still 4.00 back then
  });

  it("throws when there is no DFEDTARU 20 trading days back, so the source fails", () => {
    const dgs2 = fixtureObs("DGS2");
    const target = fixtureObs("DFEDTARU").filter((o) => o.date >= "2026-12-01");
    expect(() => fedPathReading(dgs2, target, ctx)).toThrow(/lookback/);
  });
});

describe("labelFor", () => {
  const labels = pipeline.readings.fedPath.labels;
  it("picks the first label whose max is at least the value", () => {
    expect(labelFor(-2.5, labels)).toBe("{value} hikes: cuts priced");
    expect(labelFor(-2, labels)).toBe("{value} hikes: cuts priced");
    expect(labelFor(-1.9, labels)).toBe("{value} hikes: pause priced");
    expect(labelFor(0.5, labels)).toBe("{value} hikes: pause priced");
    expect(labelFor(0.6, labels)).toBe("{value} hikes priced");
    expect(labelFor(2.9, labels)).toBe("{value} hikes priced");
    expect(labelFor(3, labels)).toBe("{value} hikes: Fed seen far behind"); // 3.0 scores -1, like 3.1
    expect(labelFor(3.1, labels)).toBe("{value} hikes: Fed seen far behind");
  });

  it("honours an exclusive max", () => {
    expect(labelFor(1, [{ max: 1, maxInclusive: false, label: "below" }, { label: "rest" }])).toBe("rest");
    expect(labelFor(1, [{ max: 1, label: "at or below" }, { label: "rest" }])).toBe("at or below");
  });
});
