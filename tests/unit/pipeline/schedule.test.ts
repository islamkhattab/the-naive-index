import { describe, expect, it } from "vitest";
import holidays from "@/config/holidays.json";
import { pipeline } from "@/config/pipeline";
import { etToUtc, nextSlot, shouldRun, slotOf, slotsOn } from "@/scripts/schedule";

const cfg = pipeline.schedule;
const closed = holidays.closed;
const min = (iso: string, minutes: number) => new Date(Date.parse(iso) + minutes * 60_000).toISOString().replace(".000Z", "Z");

describe("etToUtc", () => {
  it("uses EDT (UTC-4) in summer and EST (UTC-5) in winter", () => {
    expect(etToUtc("2026-07-15", "08:30")).toBe("2026-07-15T12:30:00Z");
    expect(etToUtc("2026-12-09", "08:30")).toBe("2026-12-09T13:30:00Z");
  });

  it("switches on 2026-03-08 (spring forward)", () => {
    expect(etToUtc("2026-03-06", "09:30")).toBe("2026-03-06T14:30:00Z");
    expect(etToUtc("2026-03-09", "09:30")).toBe("2026-03-09T13:30:00Z");
  });

  it("switches on 2026-11-01 (fall back)", () => {
    expect(etToUtc("2026-10-30", "16:30")).toBe("2026-10-30T20:30:00Z");
    expect(etToUtc("2026-11-02", "16:30")).toBe("2026-11-02T21:30:00Z");
  });
});

describe("slotsOn", () => {
  it("returns the 5 slots on a trading day", () => {
    expect(slotsOn("2026-12-09", cfg, closed)).toEqual([
      "2026-12-09T14:30:00Z",
      "2026-12-09T16:30:00Z",
      "2026-12-09T18:30:00Z",
      "2026-12-09T20:30:00Z",
      "2026-12-09T21:30:00Z",
    ]);
  });

  it("returns none on a weekend or a holiday", () => {
    expect(slotsOn("2026-12-12", cfg, closed)).toEqual([]);
    expect(slotsOn("2026-11-26", cfg, closed)).toEqual([]);
  });
});

describe("slotOf", () => {
  it("is the latest slot at or before now", () => {
    expect(slotOf("2026-12-09T16:29:59Z", cfg, closed)).toBe("2026-12-09T14:30:00Z");
    expect(slotOf("2026-12-09T16:30:00Z", cfg, closed)).toBe("2026-12-09T16:30:00Z");
  });

  it("looks back across a weekend", () => {
    expect(slotOf("2026-12-13T15:00:00Z", cfg, closed)).toBe("2026-12-11T21:30:00Z");
  });

  it("looks back across a holiday", () => {
    expect(slotOf("2026-11-26T15:00:00Z", cfg, closed)).toBe("2026-11-25T21:30:00Z");
  });

  it("is the previous evening slot before the first slot of the day", () => {
    expect(slotOf("2026-12-09T14:00:00Z", cfg, closed)).toBe("2026-12-08T21:30:00Z");
  });
});

describe("shouldRun", () => {
  const slot = "2026-12-09T16:30:00Z";
  const last = "2026-12-09T14:30:00Z";

  it("serves a slot at +0 and +44 minutes and returns that slot", () => {
    expect(shouldRun(slot, last, cfg, closed)).toEqual({ run: true, slot });
    expect(shouldRun(min(slot, 44), last, cfg, closed)).toEqual({ run: true, slot });
  });

  it("does not serve at +46 minutes", () => {
    const r = shouldRun(min(slot, 46), last, cfg, closed);
    expect(r.run).toBe(false);
  });

  it("does not serve before the slot (the earlier slot is already served)", () => {
    expect(shouldRun(min(slot, -1), last, cfg, closed).run).toBe(false);
  });

  it("does not serve when lastSlot is at or after the slot", () => {
    expect(shouldRun(min(slot, 5), slot, cfg, closed).run).toBe(false);
    expect(shouldRun(min(slot, 5), "2026-12-09T17:00:00Z", cfg, closed).run).toBe(false);
  });

  it("serves with no last slot (a bootstrap run)", () => {
    expect(shouldRun(min(slot, 5), null, cfg, closed)).toEqual({ run: true, slot });
  });

  it("never returns a slot after now", () => {
    for (let m = 0; m < 24 * 60; m += 7) {
      const now = min("2026-12-09T00:00:00Z", m);
      const r = shouldRun(now, null, cfg, closed);
      if (r.run) expect(Date.parse(r.slot)).toBeLessThanOrEqual(Date.parse(now));
    }
  });

  it("serves nothing on a weekend or a holiday", () => {
    expect(shouldRun("2026-12-12T15:00:00Z", null, cfg, closed).run).toBe(false);
    expect(shouldRun("2026-11-26T15:00:00Z", null, cfg, closed).run).toBe(false);
  });

  it("handles the DST change (the 09:30 slot is 13:30Z in summer)", () => {
    expect(shouldRun("2026-07-15T13:37:00Z", null, cfg, closed)).toEqual({ run: true, slot: "2026-07-15T13:30:00Z" });
  });
});

describe("nextSlot", () => {
  it("is the first slot after now", () => {
    expect(nextSlot("2026-12-09T14:30:00Z", cfg, closed)).toBe("2026-12-09T16:30:00Z");
    expect(nextSlot("2026-12-09T14:00:00Z", cfg, closed)).toBe("2026-12-09T14:30:00Z");
  });

  it("skips Friday evening to Monday 09:30", () => {
    expect(nextSlot("2026-12-11T21:30:00Z", cfg, closed)).toBe("2026-12-14T14:30:00Z");
  });

  it("skips holidays", () => {
    expect(nextSlot("2026-11-25T21:30:00Z", cfg, closed)).toBe("2026-11-27T14:30:00Z");
  });
});
