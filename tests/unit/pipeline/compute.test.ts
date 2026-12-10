import { describe, expect, it } from "vitest";
import { pipeline } from "@/config/pipeline";
import { signals } from "@/config/signals.config";
import { Reading } from "@/lib/schema";
import { SIGNAL_SERIES, computeReadings, nextReleaseText } from "@/scripts/readings/compute";
import { ctx, rawFromFixtures } from "./helpers";

const { nextRelease: _unused, ...base } = ctx;
void _unused;
const next = { cpi: "Dec 10, 8:30am", jobs: "Jan 8, 8:30am" };

describe("SIGNAL_SERIES", () => {
  it("maps every FRED signal to series in config/pipeline.ts, and every series is used", () => {
    const used = new Set<string>(Object.values(SIGNAL_SERIES).flat());
    expect([...used].sort()).toEqual(Object.keys(pipeline.fred.series).sort());
    for (const id of Object.keys(SIGNAL_SERIES)) {
      expect(Object.keys(pipeline.readings)).toContain(id);
      expect(signals.some((s) => s.id === id)).toBe(true);
    }
  });
});

describe("computeReadings", () => {
  it("gives the 7 FRED signals a reading that passes Reading.parse when every source is ok", () => {
    const r = computeReadings(rawFromFixtures(), {}, base, next);
    expect(Object.keys(r.readings).sort()).toEqual(Object.keys(SIGNAL_SERIES).sort());
    for (const reading of Object.values(r.readings)) expect(() => Reading.parse(reading)).not.toThrow();
    expect(r.failed).toEqual([]);
    expect(r.fallback).toEqual([]);
    expect(r.cache).toEqual(r.readings);
  });

  it("uses the right next-release text per signal", () => {
    const r = computeReadings(rawFromFixtures(), {}, base, next);
    expect(r.readings.cpi?.note).toBe("Next print Dec 10, 8:30am");
    expect(r.readings.jobs?.note).toBe("Next report Jan 8, 8:30am");
  });

  it("a failed series keeps the cached reading with its original asOf; the others update", () => {
    const good = computeReadings(rawFromFixtures(), {}, base, next).cache;
    const old = { ...good.yield10!, asOf: "2026-12-01", value: 4.9 };
    const raw = rawFromFixtures();
    raw.DGS10 = { id: "DGS10", status: "failed", observations: [], error: "DGS10: HTTP 500" };
    const r = computeReadings(raw, { ...good, yield10: old }, base, next);
    expect(r.readings.yield10).toEqual(old);
    expect(r.cache.yield10).toEqual(old);
    expect(r.readings.breakeven10?.value).toBe(2.3);
    expect(r.failed).toEqual([{ id: "DGS10", error: "DGS10: HTTP 500" }]);
    expect(r.fallback).toEqual(["yield10"]);
  });

  it("with no cache a failed signal is null", () => {
    const raw = rawFromFixtures();
    raw.DCOILBRENTEU = { id: "DCOILBRENTEU", status: "failed", observations: [], error: "x" };
    const r = computeReadings(raw, {}, base, next);
    expect(r.readings.brent).toBeNull();
    expect(r.cache.brent).toBeUndefined();
  });

  it("fed path fails when either of its series fails", () => {
    const raw = rawFromFixtures();
    raw.DFEDTARU = { id: "DFEDTARU", status: "failed", observations: [], error: "x" };
    const r = computeReadings(raw, {}, base, next);
    expect(r.readings.fedPath).toBeNull();
    expect(r.fallback).toEqual(["fedPath"]);
  });

  it("a series that downloads fine but cannot be turned into a reading counts as failed", () => {
    const raw = rawFromFixtures();
    raw.CPIAUCSL = { ...raw.CPIAUCSL, observations: raw.CPIAUCSL.observations.slice(-10) };
    const r = computeReadings(raw, {}, base, next);
    expect(r.readings.cpi).toBeNull();
    expect(r.failed).toHaveLength(1);
    expect(r.failed[0].id).toBe("CPIAUCSL");
    expect(r.failed[0].error).toMatch(/year-over-year/);
  });
});

describe("computeReadings, truncated daily series (finding 8)", () => {
  it("a daily series shorter than the 20-day lookback fails its source and falls back to the cache", () => {
    const good = computeReadings(rawFromFixtures(), {}, base, next).cache;
    const old = { ...good.yield10!, asOf: "2026-12-01", value: 4.9 };
    const raw = rawFromFixtures();
    raw.DGS10 = { ...raw.DGS10, observations: raw.DGS10.observations.slice(-5) };
    const r = computeReadings(raw, { ...good, yield10: old }, base, next);
    expect(r.readings.yield10).toEqual(old);
    expect(r.fallback).toEqual(["yield10"]);
    expect(r.failed.map((f) => f.id)).toEqual(["DGS10"]);
    expect(r.failed[0].error).toMatch(/lookback/);
  });

  it("a fed path without a policy rate 20 days back fails DGS2 and falls back", () => {
    const raw = rawFromFixtures();
    raw.DFEDTARU = { ...raw.DFEDTARU, observations: raw.DFEDTARU.observations.filter((o) => o.date >= "2026-12-01") };
    const r = computeReadings(raw, {}, base, next);
    expect(r.readings.fedPath).toBeNull();
    expect(r.fallback).toEqual(["fedPath"]);
    expect(r.failed.map((f) => f.id)).toEqual(["DGS2"]);
  });
});

describe("computeReadings, cached note on fallback (finding 15)", () => {
  it("recomputes the 'Next print' note of a cached CPI reading from the current release list", () => {
    const good = computeReadings(rawFromFixtures(), {}, base, next).cache;
    const old = { ...good.cpi!, note: "Next print Nov 13, 8:30am" };
    const raw = rawFromFixtures();
    raw.CPIAUCSL = { id: "CPIAUCSL", status: "failed", observations: [], error: "x" };
    raw.PAYEMS = { id: "PAYEMS", status: "failed", observations: [], error: "x" };
    const r = computeReadings(raw, { ...good, cpi: old, jobs: { ...good.jobs!, note: "Next report Dec 4, 8:30am" } }, base, next);
    expect(r.readings.cpi).toEqual({ ...old, note: "Next print Dec 10, 8:30am" });
    expect(r.readings.jobs?.note).toBe("Next report Jan 8, 8:30am");
    expect(r.readings.cpi?.asOf).toBe(old.asOf);
  });
});

describe("nextReleaseText", () => {
  it("formats the first release at or after now, or says the date is TBA", () => {
    const releases = { cpi: ["2026-11-13T13:30:00Z", "2026-12-10T13:30:00Z"], jobs: [] as string[] };
    const t = nextReleaseText(releases, "2026-12-09T14:30:00Z");
    expect(t.cpi).toBe("Dec 10, 8:30am");
    expect(t.jobs).toBe("Date TBA");
  });
});
