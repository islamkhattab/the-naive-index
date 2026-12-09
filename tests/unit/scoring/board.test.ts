import { describe, expect, it } from "vitest";
import events from "@/config/events.2026-2027.json";
import holidays from "@/config/holidays.json";
import { scoring } from "@/config/scoring";
import { HUMAN_READING_TTL_DAYS, signals } from "@/config/signals.config";
import { zones } from "@/config/zones";
import readings from "@/data/fixtures/dec8/readings.json";
import human from "@/data/fixtures/dec8/human.json";
import historyFixture from "@/data/fixtures/dec8/history.json";
import { activeOverrides, buildBoard, calendarEvents, type EngineConfig } from "@/lib/board";
import {
  BoardInput,
  EventsConfig,
  History,
  HolidaysConfig,
  Latest,
  OverridesConfig,
  type SignalConfig,
} from "@/lib/schema";

const input = () => BoardInput.parse(structuredClone({ ...readings, human }));
const history = History.parse(historyFixture);
const noOverrides = OverridesConfig.parse({ signals: {}, verdict: null });

const config = (over: Partial<EngineConfig> = {}): EngineConfig => ({
  signals,
  zones,
  holidays: HolidaysConfig.parse(holidays),
  events: EventsConfig.parse(events),
  overrides: noOverrides,
  scoring,
  humanTtlDays: HUMAN_READING_TTL_DAYS,
  ...over,
});

const sig = (board: Latest, id: string) => board.signals.find((s) => s.id === id)!;

describe("activeOverrides", () => {
  const o = OverridesConfig.parse({
    signals: {
      yield10: { score: 2, setAt: "2026-12-01", expiresAt: "2026-12-09T00:00:00Z" },
      brent: { score: 1, setAt: "2026-12-01", expiresAt: "2026-12-08T19:00:00Z" },
    },
    verdict: { label: "X", reason: "Y", setAt: "2026-12-01", expiresAt: "2026-12-08T19:00:00Z" },
  });

  it("keeps overrides before their expiry and drops those at or after it", () => {
    const active = activeOverrides(o, "2026-12-08T19:00:00Z");
    expect(Object.keys(active.signals)).toEqual(["yield10"]);
    expect(active.verdict).toBeNull();
    expect(activeOverrides(o, "2026-12-08T18:59:59Z").verdict).not.toBeNull();
    expect(activeOverrides(o, "2026-12-09T00:00:00Z").signals).toEqual({});
  });
});

describe("calendarEvents", () => {
  it("merges FOMC dates and release dates with their tier", () => {
    const all = calendarEvents(EventsConfig.parse(events), readings.releases, scoring);
    expect(all.filter((e) => e.id === "fomc").length).toBe(EventsConfig.parse(events).fomc.length);
    expect(all.filter((e) => e.id === "cpi").map((e) => e.at)).toEqual(readings.releases.cpi);
    expect(all.every((e) => e.tier === 1)).toBe(true);
  });
});

describe("buildBoard on the Dec 8 inputs", () => {
  const board = buildBoard(input(), history, config());

  it("validates against Latest", () => {
    expect(() => Latest.parse(board)).not.toThrow();
  });

  it("sets index, zone, quarter and verdict", () => {
    expect(board.index).toBe(45);
    expect(board.zone).toBe("tabs-open");
    expect(board.verdict.quarter).toBe("2027Q1");
    expect(board.verdict.label).toBe("Leaning bull-moderate, not confirmed");
    expect(board.verdict.counts).toEqual({ bullish: 2, improving: 3, pending: 2, bearish: 3, neutral: 0 });
    expect(board.verdict.override).toBeNull();
    expect(board.trend20d).toBe(6);
    expect(board.delta1d).toBeNull();
  });

  it("lists only fomc and cpi in events, soonest first", () => {
    expect(board.events.map((e) => e.id)).toEqual(["fomc", "cpi"]);
    expect(board.events[0]).toEqual({ id: "fomc", name: "Fed decision", at: "2026-12-09T19:00:00Z", tier: 1 });
  });

  it("makes event tiles Pending inside the window", () => {
    expect(sig(board, "fomc")).toMatchObject({
      kind: "event", score: null, status: "pending", display: "Dec 9", nextEventAt: "2026-12-09T19:00:00Z",
      value: null, spark: null, stale: false, asOf: "2026-12-08", override: null,
    });
    expect(sig(board, "cpiDate")).toMatchObject({ display: "Dec 10, 8:30am", note: "November CPI" });
  });

  it("turns event tiles Neutral outside the window", () => {
    const later = input();
    later.now = "2026-12-05T19:00:00Z"; // FOMC is 96 h away
    const b = buildBoard(later, history, config());
    expect(sig(b, "fomc").status).toBe("neutral");
    expect(sig(b, "fomc").nextEventAt).toBe("2026-12-09T19:00:00Z");
  });

  it("never counts event tiles", () => {
    const total = Object.values(board.verdict.counts).reduce((a, b) => a + b, 0);
    expect(total).toBe(10);
  });

  it("emits human-read signals with a receipt", () => {
    expect(sig(board, "spy")).toMatchObject({
      value: null, spark: null, stale: false, asOf: "2026-12-07", display: "Higher low held, above the 50-week average", note: "Trend: flat",
      source: { kind: "human", name: "Read by a human", readAt: "2026-12-07T22:00:00Z", expiresAt: "2026-12-14T22:00:00Z" },
    });
  });

  it("goes stale on 2026-12-15 for human signals", () => {
    const i = input();
    i.now = "2026-12-15T19:00:00Z";
    expect(sig(buildBoard(i, history, config()), "spy").stale).toBe(true);
  });

  it("keeps the last 5 spark values", () => {
    const i = input();
    i.readings.yield10!.spark = [4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8];
    expect(sig(buildBoard(i, history, config()), "yield10").spark).toEqual([4.4, 4.5, 4.6, 4.7, 4.8]);
  });

  it("follows config order and the Latest key order", () => {
    expect(board.signals.map((s) => s.id)).toEqual(signals.map((s) => s.id));
    expect(Object.keys(board)).toEqual(Object.keys(Latest.shape));
  });
});

describe("overrides", () => {
  const active = (extra: object) =>
    OverridesConfig.parse({ signals: {}, verdict: null, ...extra });

  it("a score override changes score, status, index and counts and is emitted", () => {
    const o = active({ signals: { yield10: { score: 2, setAt: "2026-12-08", expiresAt: "2026-12-15T19:00:00Z", note: "manual" } } });
    const b = buildBoard(input(), history, config({ overrides: o }));
    const y = sig(b, "yield10");
    expect(y.score).toBe(2);
    expect(y.status).toBe("bullish");
    expect(y.override).toEqual({ setAt: "2026-12-08", expiresAt: "2026-12-15T19:00:00Z", note: "manual" });
    expect(b.index).toBe(53); // sumBp −2000 + 3000 = +1000
    expect(b.verdict.counts).toEqual({ bullish: 3, improving: 3, pending: 2, bearish: 2, neutral: 0 });
  });

  it("a score override on a pending signal changes the score but not the status", () => {
    const o = active({ signals: { fedPath: { score: 2, setAt: "2026-12-08", expiresAt: "2026-12-15T19:00:00Z" } } });
    const f = sig(buildBoard(input(), history, config({ overrides: o })), "fedPath");
    expect(f.score).toBe(2);
    expect(f.status).toBe("pending");
    expect(f.override).toEqual({ setAt: "2026-12-08", expiresAt: "2026-12-15T19:00:00Z" });
  });

  it("an expired override is ignored", () => {
    const o = active({ signals: { yield10: { score: 2, setAt: "2026-12-01", expiresAt: "2026-12-08T19:00:00Z" } } });
    const b = buildBoard(input(), history, config({ overrides: o }));
    expect(sig(b, "yield10").score).toBe(-1);
    expect(sig(b, "yield10").override).toBeNull();
  });

  it("a verdict override replaces only label and reason", () => {
    const o = active({ verdict: { label: "Hold the line", reason: "Operator call.", setAt: "2026-12-08", expiresAt: "2026-12-15T19:00:00Z" } });
    const b = buildBoard(input(), history, config({ overrides: o }));
    expect(b.verdict.label).toBe("Hold the line");
    expect(b.verdict.reason).toBe("Operator call.");
    expect(b.verdict.counts).toEqual({ bullish: 2, improving: 3, pending: 2, bearish: 3, neutral: 0 });
    expect(b.verdict.override).toEqual({ setAt: "2026-12-08", expiresAt: "2026-12-15T19:00:00Z" });
    expect(b.index).toBe(45);
  });
});

describe("tuning moves the board without code changes", () => {
  it("a retuned verdict threshold changes the label", () => {
    const s = structuredClone(scoring);
    s.verdict.thresholds.moderateMargin = 3; // 2 + 3 ≥ 3 + 3 is false
    const b = buildBoard(input(), history, config({ scoring: s }));
    expect(b.verdict.label).toBe(scoring.verdict.labels.mixed);
  });
});

describe("a reading without a spark source", () => {
  it("is reported against the signal id", () => {
    const i = input();
    delete (i.readings.cpi as { inputs?: unknown }).inputs;
    expect(() => buildBoard(i, history, config())).toThrow(/cpi/);
  });
});

describe("never-read signals (research R12)", () => {
  it("a missing FRED reading scores 0, is stale and shows nothing, but its weight still counts", () => {
    const i = input();
    i.readings.yield10 = null;
    const b = buildBoard(i, history, config());
    expect(sig(b, "yield10")).toMatchObject({
      value: null, spark: null, asOf: null, stale: true, score: 0, status: "neutral",
      display: scoring.missing.display, note: scoring.missing.note,
      source: { kind: "fred", name: "FRED DGS10", url: "https://fred.stlouisfed.org/series/DGS10" },
    });
    expect(b.index).toBe(48); // yield10 −1 → 0 on a 1000 bp weight
    expect(() => Latest.parse(b)).not.toThrow();
  });

  it("an absent reading is treated the same as null", () => {
    const i = input();
    delete i.readings.brent;
    expect(sig(buildBoard(i, history, config()), "brent")).toMatchObject({ stale: true, value: null, score: 0 });
  });

  it("a null human reading scores 0, is stale, has no read dates and keeps the config link", () => {
    const withLink: SignalConfig[] = signals.map((s) =>
      s.id === "spy" ? { ...s, source: { ...s.source, url: "https://example.com/spy-chart" } } : s,
    );
    const i = input();
    i.human.spy = null;
    const b = buildBoard(i, history, config({ signals: withLink }));
    expect(sig(b, "spy")).toMatchObject({
      score: 0, stale: true, asOf: null, value: null, spark: null, display: scoring.human.missing,
      source: { kind: "human", name: "Read by a human", url: "https://example.com/spy-chart", readAt: null, expiresAt: null },
    });
    expect(() => Latest.parse(b)).not.toThrow();
  });

  it("a null human reading with no source.url in config fails loudly instead of inventing a link (HR-3 declined)", () => {
    const i = input();
    i.human.spy = null;
    expect(() => buildBoard(i, history, config())).toThrow(/spy.*source\.url/);
  });
});
