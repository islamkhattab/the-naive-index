import { describe, expect, it } from "vitest";
import holidaysFile from "@/config/holidays.json";
import latest from "@/data/latest.json";
import historyFixture from "@/data/fixtures/dec8/history.json";
import { delta1d, lastFlip, toHistoryEntry, trend20d } from "@/lib/history";
import { History, HistoryEntry, Latest, type Status } from "@/lib/schema";

const H = holidaysFile.closed;
const NOW = "2026-12-08T19:00:00Z";
const history = History.parse(historyFixture);
const board = Latest.parse(latest);

const entry = (asOf: string, index: number, statuses: Record<string, Status>) =>
  HistoryEntry.parse({
    asOf,
    index,
    zone: "tabs-open",
    counts: { bullish: 0, improving: 0, pending: 0, bearish: 0, neutral: 0 },
    signals: Object.entries(statuses).map(([id, status]) => ({ id, score: 0, status })),
  });

describe("delta1d and trend20d", () => {
  it("are null with no history", () => {
    expect(delta1d([], 45, NOW, H)).toBeNull();
    expect(trend20d([], 45, NOW, H, 20)).toBeNull();
  });

  it("delta1d uses the last board of the previous trading day", () => {
    const h = [
      entry("2026-12-07T15:00:00Z", 40, {}),
      entry("2026-12-07T21:00:00Z", 42, {}),
      entry("2026-12-04T21:00:00Z", 30, {}),
    ];
    expect(delta1d(h, 45, NOW, H)).toBe(3);
  });

  it("delta1d is null when the previous trading day has no board", () => {
    expect(delta1d(history, 45, NOW, H)).toBeNull(); // fixture has no Dec 7 board
  });

  it("delta1d skips the weekend: Monday compares with Friday", () => {
    expect(delta1d(history, 47, "2026-12-07T19:00:00Z", H)).toBe(2); // Dec 4 board has index 45
  });

  it("trend20d compares with the board 20 trading days earlier (fixture: 45 − 39 = 6)", () => {
    expect(trend20d(history, 45, NOW, H, 20)).toBe(6);
  });

  it("trend20d is null when that day has no board", () => {
    expect(trend20d(history, 45, "2026-12-09T19:00:00Z", H, 20)).toBeNull();
  });
});

describe("lastFlip", () => {
  const today = (status: Status, id = "yield10") => [{ id: id as never, kind: "scored", status }];

  it("is null with no history", () => {
    expect(lastFlip([], today("bearish"), NOW)).toBeNull();
  });

  it("finds yield10 improving to bearish at 2026-12-04 in the fixture", () => {
    const todays = board.signals.map((s) => ({ id: s.id, kind: s.kind, status: s.status }));
    expect(lastFlip(history, todays, NOW)).toEqual({
      signalId: "yield10",
      from: "improving",
      to: "bearish",
      at: "2026-12-04",
    });
  });

  it("dates a flip that happens today with today's date", () => {
    const h = [entry("2026-12-04T15:00:00Z", 45, { yield10: "bearish" })];
    expect(lastFlip(h, today("improving"), NOW)).toEqual({
      signalId: "yield10",
      from: "bearish",
      to: "improving",
      at: "2026-12-08",
    });
  });

  it("prefers the most recent flip, and config order within one board", () => {
    const h = [
      entry("2026-12-03T15:00:00Z", 45, { fedPath: "neutral", yield10: "neutral", brent: "neutral" }),
      entry("2026-12-04T15:00:00Z", 45, { fedPath: "neutral", yield10: "bearish", brent: "neutral" }),
    ];
    const todays = [
      { id: "fedPath" as const, kind: "scored", status: "bullish" as Status },
      { id: "yield10" as const, kind: "scored", status: "bearish" as Status },
      { id: "brent" as const, kind: "scored", status: "improving" as Status },
    ];
    const flip = lastFlip(h, todays, NOW);
    expect(flip?.signalId).toBe("fedPath");
    expect(flip?.at).toBe("2026-12-08");
  });

  it("ignores event tiles", () => {
    const h = [entry("2026-12-04T15:00:00Z", 45, { fomc: "neutral" })];
    expect(lastFlip(h, [{ id: "fomc", kind: "event", status: "pending" }], NOW)).toBeNull();
  });

  it("is null when nothing changed", () => {
    const h = [entry("2026-12-04T15:00:00Z", 45, { yield10: "bearish" })];
    expect(lastFlip(h, today("bearish"), NOW)).toBeNull();
  });
});

describe("toHistoryEntry", () => {
  it("produces an entry that parses with HistoryEntry and carries no values", () => {
    const e = toHistoryEntry(board);
    expect(HistoryEntry.parse(e)).toEqual(e);
    expect(e.index).toBe(45);
    expect(e.asOf).toBe(board.asOf);
    expect(e.counts).toEqual(board.verdict.counts);
    expect(e.signals).toHaveLength(board.signals.length);
    expect(e.signals[0]).toEqual({ id: "fedPath", score: 0, status: "pending" });
    expect(JSON.stringify(e)).not.toContain("value");
  });
});
