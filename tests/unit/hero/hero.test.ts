import { describe, expect, it } from "vitest";
import {
  chipText,
  fill,
  formatEt,
  needleAngle,
  nextEvent,
  playbookLine,
  quarterLabel,
  tapeEvents,
  tapeText,
  verdictHeading,
  zoneById,
  zoneForIndex,
} from "@/lib/hero";
import type { BoardEvent, ZoneConfig } from "@/lib/schema";

const zones: ZoneConfig[] = [
  { id: "phone-face-down", min: 0, max: 19, name: "A", pose: "", playbook: "pa", color: "zone-1" },
  { id: "doomscrolling", min: 20, max: 39, name: "B", pose: "", playbook: "pb", color: "zone-2" },
  { id: "tabs-open", min: 40, max: 59, name: "C", pose: "", playbook: "Small steady buys only.", color: "zone-3" },
  { id: "limit-order", min: 60, max: 79, name: "D", pose: "", playbook: "pd", color: "zone-4" },
  { id: "posting-rockets", min: 80, max: 100, name: "E", pose: "", playbook: "pe", color: "zone-5" },
];

const ASOF = "2026-12-08T19:00:00Z";
const NEXT = "2026-12-08T21:00:00Z";
const fomc: BoardEvent = { id: "fomc", name: "Fed decision", at: "2026-12-09T19:00:00Z", tier: 1 };
const cpi: BoardEvent = { id: "cpi", name: "CPI", at: "2026-12-10T13:30:00Z", tier: 1 };
const copy = {
  chip: { updated: "UPDATED {time} ET", next: "NEXT DROP {time}", soon: "NEXT DROP SOON", sep: " · " },
  verdict: { heading: "{quarter} VERDICT · {date}" },
  caution: { suffix: "Do not trade the headline", sep: " · " },
  eventTime: { fomc: "date", cpi: "datetime", jobs: "datetime" } as const,
  gauge: { nextEvent: "{name} {when}." },
};

describe("needleAngle", () => {
  it("maps 0-100 to 0-180 degrees and clamps", () => {
    expect(needleAngle(0)).toBe(0);
    expect(needleAngle(45)).toBe(81);
    expect(needleAngle(100)).toBe(180);
    expect(needleAngle(-5)).toBe(0);
    expect(needleAngle(120)).toBe(180);
  });
});

describe("zoneById / zoneForIndex", () => {
  it("finds a zone by id and throws on an unknown id", () => {
    expect(zoneById("tabs-open", zones).name).toBe("C");
    expect(() => zoneById("nope" as never, zones)).toThrow();
  });
  it("maps the boundaries", () => {
    const id = (n: number) => zoneForIndex(n, zones).id;
    expect(id(0)).toBe("phone-face-down");
    expect(id(19)).toBe("phone-face-down");
    expect(id(20)).toBe("doomscrolling");
    expect(id(39)).toBe("doomscrolling");
    expect(id(40)).toBe("tabs-open");
    expect(id(59)).toBe("tabs-open");
    expect(id(60)).toBe("limit-order");
    expect(id(79)).toBe("limit-order");
    expect(id(80)).toBe("posting-rockets");
    expect(id(100)).toBe("posting-rockets");
  });
  it("throws when no zone covers the index", () => {
    expect(() => zoneForIndex(101, zones)).toThrow();
  });
});

describe("fill", () => {
  it("fills placeholders and throws on a missing key", () => {
    expect(fill("{a} and {b}", { a: "x", b: "y" })).toBe("x and y");
    expect(() => fill("{a} {b}", { a: "x" })).toThrow();
  });
});

describe("quarterLabel", () => {
  it("rewrites 2027Q1 as Q1 2027", () => {
    expect(quarterLabel("2027Q1")).toBe("Q1 2027");
  });
});

describe("formatEt", () => {
  it("formats the Dec 8 instants in New York time", () => {
    expect(formatEt(ASOF, "chip")).toBe("2:00 PM");
    expect(formatEt(NEXT, "chip")).toBe("4:00 PM");
    expect(formatEt(fomc.at, "event-date")).toBe("Dec 9");
    expect(formatEt(cpi.at, "event-datetime")).toBe("Dec 10, 8:30am");
    expect(formatEt(ASOF, "short-date")).toBe("DEC 8");
  });
  it("uses EDT in July", () => {
    expect(formatEt("2027-07-08T18:00:00Z", "chip")).toBe("2:00 PM");
  });
  it("rolls the date by the New York day, not UTC", () => {
    expect(formatEt("2026-12-09T02:00:00Z", "short-date")).toBe("DEC 8");
  });
});

describe("chipText", () => {
  it("shows both times before the next drop", () => {
    expect(chipText(ASOF, NEXT, new Date(ASOF), copy)).toBe("UPDATED 2:00 PM ET · NEXT DROP 4:00 PM");
  });
  it("says SOON once the next refresh has passed", () => {
    expect(chipText(ASOF, NEXT, new Date("2026-12-08T21:01:00Z"), copy)).toBe("UPDATED 2:00 PM ET · NEXT DROP SOON");
  });
  it("still shows the time at exactly nextRefresh", () => {
    expect(chipText(ASOF, NEXT, new Date(NEXT), copy)).toBe("UPDATED 2:00 PM ET · NEXT DROP 4:00 PM");
  });
});

describe("verdictHeading", () => {
  it("joins the quarter and the board date", () => {
    expect(verdictHeading("2027Q1", ASOF, copy)).toBe("Q1 2027 VERDICT · DEC 8");
  });
});

describe("nextEvent", () => {
  it("is the earliest event at or after asOf, any tier", () => {
    const t2: BoardEvent = { id: "jobs", name: "Jobs report", at: "2026-12-08T20:00:00Z", tier: 2 };
    expect(nextEvent([cpi, fomc], ASOF)).toEqual(fomc);
    expect(nextEvent([cpi, fomc, t2], ASOF)).toEqual(t2);
  });
  it("is null when nothing is ahead", () => {
    expect(nextEvent([], ASOF)).toBeNull();
    expect(nextEvent([fomc], "2026-12-20T00:00:00Z")).toBeNull();
  });
});

describe("tapeEvents / tapeText", () => {
  const t2: BoardEvent = { id: "jobs", name: "Jobs report", at: "2026-12-09T20:00:00Z", tier: 2 };
  it("keeps tier 1 inside the window, sorted by time", () => {
    expect(tapeEvents([cpi, t2, fomc], ASOF, () => true)).toEqual([fomc, cpi]);
  });
  it("is empty when the predicate says no", () => {
    expect(tapeEvents([fomc, cpi], ASOF, () => false)).toEqual([]);
  });
  it("passes the event time and the board clock to the predicate", () => {
    const seen: [string, string][] = [];
    tapeEvents([fomc], ASOF, (at, now) => {
      seen.push([at, now]);
      return true;
    });
    expect(seen).toEqual([[fomc.at, ASOF]]);
  });
  it("renders the exact tape text", () => {
    expect(tapeText([fomc, cpi], copy)).toBe("Fed decision Dec 9 · CPI Dec 10, 8:30am · Do not trade the headline");
  });
  it("is null for no events", () => {
    expect(tapeText([], copy)).toBeNull();
  });
});

describe("playbookLine", () => {
  it("appends the next event", () => {
    expect(playbookLine(zones[2], fomc, copy)).toBe("Small steady buys only. Fed decision Dec 9.");
  });
  it("stands alone with no next event", () => {
    expect(playbookLine(zones[2], null, copy)).toBe("Small steady buys only.");
  });
});
