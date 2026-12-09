import { describe, expect, it, vi } from "vitest";
import holidaysFile from "@/config/holidays.json";
import {
  addDays,
  formatDateList,
  formatEventDate,
  isTradingDay,
  isWithinEventWindow,
  monthName,
  nextQuarter,
  nyDate,
  shiftTradingDays,
  tradingDaysBetween,
} from "@/lib/calendar";

const H = holidaysFile.closed;

describe("nyDate", () => {
  it("uses New York time on both sides of the Nov 1, 2026 DST change", () => {
    // EDT (UTC-4) until 06:00Z on Nov 1, EST (UTC-5) after.
    expect(nyDate("2026-11-01T03:30:00Z")).toBe("2026-10-31");
    expect(nyDate("2026-11-01T04:30:00Z")).toBe("2026-11-01");
    expect(nyDate("2026-11-02T04:30:00Z")).toBe("2026-11-01");
    expect(nyDate("2026-11-02T05:30:00Z")).toBe("2026-11-02");
    expect(nyDate("2026-12-08T19:00:00Z")).toBe("2026-12-08");
  });
});

describe("isTradingDay", () => {
  it("is false on weekends and holidays, true on early closes", () => {
    expect(isTradingDay("2026-12-05", H)).toBe(false); // Saturday
    expect(isTradingDay("2026-12-06", H)).toBe(false); // Sunday
    expect(isTradingDay("2026-11-26", H)).toBe(false); // Thanksgiving
    expect(isTradingDay("2026-11-27", H)).toBe(true); // early close
    expect(isTradingDay("2026-12-08", H)).toBe(true);
  });
});

describe("tradingDaysBetween", () => {
  it("counts trading days in (from, to]", () => {
    expect(tradingDaysBetween("2026-12-04", "2026-12-08", H)).toBe(2);
    expect(tradingDaysBetween("2026-11-25", "2026-11-27", H)).toBe(1); // across Thanksgiving
    expect(tradingDaysBetween("2026-12-08", "2026-12-08", H)).toBe(0);
    expect(tradingDaysBetween("2026-12-08", "2026-12-04", H)).toBe(0);
  });
});

describe("shiftTradingDays", () => {
  it("steps back and forward over weekends and holidays", () => {
    expect(shiftTradingDays("2026-12-08", -1, H)).toBe("2026-12-07");
    expect(shiftTradingDays("2026-12-07", -1, H)).toBe("2026-12-04");
    expect(shiftTradingDays("2026-12-08", -20, H)).toBe("2026-11-09");
    expect(shiftTradingDays("2026-11-25", 1, H)).toBe("2026-11-27");
    expect(shiftTradingDays("2026-12-08", 0, H)).toBe("2026-12-08");
  });
});

describe("isWithinEventWindow", () => {
  const now = "2026-12-08T19:00:00Z";
  it("is inclusive at 0 h and 48 h, exclusive beyond and for the past", () => {
    expect(isWithinEventWindow(now, now, 48)).toBe(true);
    expect(isWithinEventWindow("2026-12-10T19:00:00Z", now, 48)).toBe(true);
    expect(isWithinEventWindow("2026-12-10T19:00:00.001Z", now, 48)).toBe(false);
    expect(isWithinEventWindow("2026-12-08T18:59:59Z", now, 48)).toBe(false);
  });
});

describe("addDays", () => {
  it("adds whole days to an ISO instant without milliseconds", () => {
    expect(addDays("2026-12-07T22:00:00Z", 7)).toBe("2026-12-14T22:00:00Z");
    expect(addDays("2026-12-28T22:00:00Z", 7)).toBe("2027-01-04T22:00:00Z");
  });
});

describe("nextQuarter", () => {
  it("returns the calendar quarter after the NY board date", () => {
    expect(nextQuarter("2026-12-08T19:00:00Z")).toBe("2027Q1");
    expect(nextQuarter("2027-03-31T19:00:00Z")).toBe("2027Q2");
    expect(nextQuarter("2026-01-02T19:00:00Z")).toBe("2026Q2");
  });
});

describe("formatEventDate", () => {
  it("formats in New York time, with optional time", () => {
    expect(formatEventDate("2026-12-09T19:00:00Z", false)).toBe("Dec 9");
    expect(formatEventDate("2026-12-10T13:30:00Z", true)).toBe("Dec 10, 8:30am");
    expect(formatEventDate("2026-12-09T19:00:00Z", true)).toBe("Dec 9, 2:00pm");
  });
});

describe("formatEventDate: no hour part (SF10)", () => {
  it("throws instead of printing NaN", () => {
    const spy = vi.spyOn(Intl.DateTimeFormat.prototype, "formatToParts").mockReturnValue([{ type: "minute", value: "30" }]);
    try {
      expect(() => formatEventDate("2026-12-10T13:30:00Z", true)).toThrow(/no hour part/);
    } finally {
      spy.mockRestore();
    }
    expect(formatEventDate("2026-12-10T13:30:00Z", true)).toBe("Dec 10, 8:30am");
  });
  it("does not need the hour when the time is hidden", () => {
    expect(formatEventDate("2026-12-10T13:30:00Z", false)).toBe("Dec 10");
  });
});

describe("formatDateList", () => {
  it("compresses dates that share a month", () => {
    expect(formatDateList(["2026-12-09"])).toBe("Dec 9");
    expect(formatDateList(["2026-12-09", "2026-12-10"])).toBe("Dec 9 and 10");
    expect(formatDateList(["2026-12-09", "2026-12-10", "2026-12-11"])).toBe("Dec 9, 10 and 11");
    expect(formatDateList(["2026-12-31", "2027-01-02"])).toBe("Dec 31 and Jan 2");
  });
});

describe("monthName", () => {
  it("offsets by whole months", () => {
    expect(monthName("2026-12-10", -1)).toBe("November");
    expect(monthName("2026-01-10", -1)).toBe("December");
    expect(monthName("2026-12-10", 0)).toBe("December");
  });
});
