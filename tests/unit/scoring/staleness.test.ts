import { describe, expect, it } from "vitest";
import holidaysFile from "@/config/holidays.json";
import readings from "@/data/fixtures/dec8/readings.json";
import { isStaleDaily, isStaleHuman, isStaleMonthly } from "@/lib/calendar";

const H = holidaysFile.closed;

describe("isStaleDaily (stale when more than 2 US trading days old)", () => {
  it("is fresh at exactly 2 trading days, stale at 3", () => {
    expect(isStaleDaily("2026-12-04", "2026-12-08T19:00:00Z", H, 2)).toBe(false); // Dec 7, 8
    expect(isStaleDaily("2026-12-04", "2026-12-09T19:00:00Z", H, 2)).toBe(true); // Dec 7, 8, 9
  });
  it("skips weekends and holidays", () => {
    expect(isStaleDaily("2026-11-25", "2026-11-30T19:00:00Z", H, 2)).toBe(false); // 27, 30 (26 closed)
    expect(isStaleDaily("2026-11-25", "2026-12-01T19:00:00Z", H, 2)).toBe(true);
    expect(isStaleDaily("2026-12-04", "2026-12-07T19:00:00Z", H, 2)).toBe(false);
  });
  it("brent from Dec 4 is fresh on Dec 8", () => {
    expect(isStaleDaily("2026-12-04", readings.now, H, 2)).toBe(false);
  });
});

describe("isStaleMonthly (by the release calendar)", () => {
  const { cpi, jobs } = readings.releases;

  it("cpi asOf 2026-10-01 is fresh on Dec 8", () => {
    expect(isStaleMonthly("2026-10-01", cpi, "2026-12-08T19:00:00Z", H, 2)).toBe(false);
  });
  it("cpi is stale once the Dec 10 release is more than 2 trading days past", () => {
    expect(isStaleMonthly("2026-10-01", cpi, "2026-12-14T19:00:00Z", H, 2)).toBe(false); // Dec 11, 14: 2 days
    expect(isStaleMonthly("2026-10-01", cpi, "2026-12-16T19:00:00Z", H, 2)).toBe(true);
  });
  it("cpi with the November print is fresh after the Dec 10 release", () => {
    expect(isStaleMonthly("2026-11-01", cpi, "2026-12-16T19:00:00Z", H, 2)).toBe(false);
  });
  it("jobs: the Dec 4 release is only 2 trading days past on Dec 8, so still fresh", () => {
    expect(isStaleMonthly("2026-11-01", jobs, "2026-12-08T19:00:00Z", H, 2)).toBe(false);
    expect(isStaleMonthly("2026-10-01", jobs, "2026-12-08T19:00:00Z", H, 2)).toBe(false); // October fits the Nov 6 release
  });
  it("jobs is stale when the November print is missing 3 trading days after Dec 4", () => {
    expect(isStaleMonthly("2026-10-01", jobs, "2026-12-09T19:00:00Z", H, 2)).toBe(true);
  });
  it("is stale, never fresh, when no release data is due to judge by (SF2)", () => {
    expect(isStaleMonthly("2026-10-01", [], "2026-12-08T19:00:00Z", H, 2)).toBe(true);
    expect(isStaleMonthly("2026-10-01", ["2027-01-08T13:30:00Z"], "2026-12-08T19:00:00Z", H, 2)).toBe(true);
    // a release only 2 trading days past is not due yet either
    expect(isStaleMonthly("2026-10-01", ["2026-12-04T13:30:00Z"], "2026-12-08T19:00:00Z", H, 2)).toBe(true);
  });
});

describe("isStaleHuman (7 days)", () => {
  const readAt = "2026-12-07T22:00:00Z";
  it("is stale at readAt + 7 d exactly, fresh 1 ms before", () => {
    expect(isStaleHuman(readAt, "2026-12-14T22:00:00Z", 7)).toBe(true);
    expect(isStaleHuman(readAt, "2026-12-14T21:59:59.999Z", 7)).toBe(false);
    expect(isStaleHuman(readAt, "2026-12-15T19:00:00Z", 7)).toBe(true);
    expect(isStaleHuman(readAt, "2026-12-08T19:00:00Z", 7)).toBe(false);
  });
});
