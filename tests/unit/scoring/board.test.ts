import { describe, expect, it } from "vitest";
import events from "@/config/events.2026-2027.json";
import holidays from "@/config/holidays.json";
import { engineTuning, scoring } from "@/config/scoring";
import { site } from "@/config/site";
import { HUMAN_READING_TTL_DAYS, signals } from "@/config/signals.config";
import { zones } from "@/config/zones";
import readings from "@/data/fixtures/dec8/readings.json";
import human from "@/data/fixtures/dec8/human.json";
import historyFixture from "@/data/fixtures/dec8/history.json";
import { activeOverrides, buildBoard, calendarEvents, calendarProblems, type EngineConfig } from "@/lib/board";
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
  notReadYet: site.evidence.notReadYet,
  tuning: engineTuning,
  mode: "fixture",
  ...over,
});

const sig = (board: Latest, id: string) => board.signals.find((s) => s.id === id)!;

describe("activeOverrides", () => {
  const o = OverridesConfig.parse({
    signals: {
      yield10: { value: 4.2, display: "4.2%", setAt: "2026-12-01", expiresAt: "2026-12-09T00:00:00Z" },
      brent: { value: 80, display: "$80", setAt: "2026-12-01", expiresAt: "2026-12-08T19:00:00Z" },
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
    expect(board.index).toBe(46); // v2 weights; the v1 golden (45) is in golden.test.ts
    expect(board.zone).toBe("tabs-open");
    expect(board.verdict.quarter).toBe("2027Q1");
    expect(board.verdict.label).toBe("Leaning bull-moderate, not confirmed");
    // the 10-yr is context only under v2, so it counts as neutral instead of bearish
    expect(board.verdict.counts).toEqual({ bullish: 2, improving: 3, pending: 2, bearish: 2, neutral: 1 });
    expect(board.verdict.override).toBeNull();
    expect(board.trend20d).toBe(7); // 46 − 39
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
    for (const r of Object.values(later.readings)) if (r) r.asOf = "2026-12-04"; // nothing from the future
    for (const h of Object.values(later.human)) if (h) h.readAt = "2026-12-04T22:00:00Z";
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

describe("overrides (D2: a hand-entered value in place of the source reading)", () => {
  const active = (extra: object) => OverridesConfig.parse({ signals: {}, verdict: null, ...extra });
  const until = "2026-12-15T19:00:00Z";

  it("scores the entered value through the normal bands and changes status, index and counts", () => {
    const o = active({ signals: { realYield: { value: 1.8, display: "1.8% (hand)", setAt: "2026-12-08", expiresAt: until, note: "manual" } } });
    const b = buildBoard(input(), history, config({ overrides: o }));
    expect(sig(b, "realYield")).toMatchObject({
      value: 1.8, display: "1.8% (hand)", score: 1, status: "bullish", stale: false, asOf: "2026-12-08",
      override: { setAt: "2026-12-08", expiresAt: until, note: "manual" },
    });
    expect(b.index).toBe(54); // realYield −1 → +1 on 1500 bp: sumBp −1500 + 3000 = 1500 → 53.75
    expect(b.verdict.counts).toEqual({ bullish: 3, improving: 3, pending: 2, bearish: 1, neutral: 1 });
  });

  it("takes value20d from the source reading for Improving", () => {
    // source brent 91 (value20d 96) is Improving; an override of 99 scores −1 (v2: over $95), so it is Bearish
    const o = active({ signals: { brent: { value: 99, display: "$99", setAt: "2026-12-08", expiresAt: until } } });
    const b = buildBoard(input(), history, config({ overrides: o }));
    expect(sig(b, "brent")).toMatchObject({ score: -1, status: "bearish", spark: expect.any(Array) });
    const near = active({ signals: { brent: { value: 92, display: "$92", setAt: "2026-12-08", expiresAt: until } } });
    expect(sig(buildBoard(input(), history, config({ overrides: near })), "brent").status).toBe("improving");
  });

  it("is not stale while active, even when the source reading is", () => {
    const i = input();
    i.now = "2026-12-12T19:00:00Z";
    expect(sig(buildBoard(i, history, config()), "brent").stale).toBe(true);
    const o = active({ signals: { brent: { value: 92, display: "$92", setAt: "2026-12-12", expiresAt: until } } });
    expect(sig(buildBoard(i, history, config({ overrides: o })), "brent").stale).toBe(false);
  });

  it("stands in for a signal that has no source reading at all", () => {
    const i = input();
    i.readings.realYield = null;
    const o = active({ signals: { realYield: { value: 1.8, display: "1.8%", setAt: "2026-12-08", expiresAt: until } } });
    expect(sig(buildBoard(i, history, config({ overrides: o })), "realYield")).toMatchObject({
      score: 1, status: "bullish", value: 1.8, spark: null, asOf: "2026-12-08",
    });
  });

  it("scores a rules signal from the override's inputs", () => {
    const o = active({
      signals: { cpi: { value: 2.3, inputs: { yoy: 2.3, yoyPrev: 2.4, yoyPrev2: 2.5 }, display: "2.3%", setAt: "2026-12-08", expiresAt: until } },
    });
    expect(sig(buildBoard(input(), history, config({ overrides: o })), "cpi")).toMatchObject({ score: 2, value: 2.3 });
    const bare = active({ signals: { cpi: { value: 2.3, display: "2.3%", setAt: "2026-12-08", expiresAt: until } } });
    expect(() => buildBoard(input(), history, config({ overrides: bare }))).toThrow(/cpi/);
  });

  it("an override on a pending signal changes the score but not the status", () => {
    const o = active({ signals: { fedPath: { value: -3, inputs: { hikes: -3 }, display: "−3", setAt: "2026-12-08", expiresAt: until } } });
    const f = sig(buildBoard(input(), history, config({ overrides: o })), "fedPath");
    expect(f.score).toBe(2);
    expect(f.status).toBe("pending");
    expect(f.override).toEqual({ setAt: "2026-12-08", expiresAt: until });
  });

  it("an expired override is ignored", () => {
    const o = active({ signals: { realYield: { value: 1.8, display: "1.8%", setAt: "2026-12-01", expiresAt: "2026-12-08T19:00:00Z" } } });
    const b = buildBoard(input(), history, config({ overrides: o }));
    expect(sig(b, "realYield").score).toBe(-1);
    expect(sig(b, "realYield").override).toBeNull();
  });

  it("rejects an override set after the board date (SF5)", () => {
    const o = active({ signals: { realYield: { value: 1.8, display: "1.8%", setAt: "2026-12-09", expiresAt: until } } });
    expect(() => buildBoard(input(), history, config({ overrides: o }))).toThrow(/realYield.*setAt/);
  });

  it("a verdict override replaces only label and reason", () => {
    const o = active({ verdict: { label: "Hold the line", reason: "Operator call.", setAt: "2026-12-08", expiresAt: until } });
    const b = buildBoard(input(), history, config({ overrides: o }));
    expect(b.verdict.label).toBe("Hold the line");
    expect(b.verdict.reason).toBe("Operator call.");
    expect(b.verdict.counts).toEqual({ bullish: 2, improving: 3, pending: 2, bearish: 2, neutral: 1 });
    expect(b.verdict.override).toEqual({ setAt: "2026-12-08", expiresAt: until });
    expect(b.index).toBe(46);
  });
});

describe("scored input must match value (SF7)", () => {
  it("throws for a bands signal whose reading inputs disagree with value", () => {
    const i = input();
    i.readings.realYield!.inputs = { value: 1.8 }; // value is 2.9
    expect(() => buildBoard(i, history, config())).toThrow(/realYield.*1\.8.*2\.9/);
  });
  it("accepts matching inputs", () => {
    const i = input();
    i.readings.realYield!.inputs = { value: 2.9 };
    expect(sig(buildBoard(i, history, config()), "realYield").score).toBe(-1);
  });
  it("applies to overrides too", () => {
    const o = OverridesConfig.parse({
      signals: { realYield: { value: 1.8, inputs: { value: 5 }, display: "x", setAt: "2026-12-08", expiresAt: "2026-12-15T19:00:00Z" } },
      verdict: null,
    });
    expect(() => buildBoard(input(), history, config({ overrides: o }))).toThrow(/realYield/);
  });
});

describe("readings from the future (SF5)", () => {
  it("rejects an asOf after the board date", () => {
    const i = input();
    i.readings.yield10!.asOf = "2026-12-09";
    expect(() => buildBoard(i, history, config())).toThrow(/yield10.*asOf/);
  });
  it("accepts an asOf on the board date (New York)", () => {
    const i = input();
    i.readings.yield10!.asOf = "2026-12-08";
    expect(() => buildBoard(i, history, config())).not.toThrow();
  });
  it("rejects a human readAt after now", () => {
    const i = input();
    i.human.spy!.readAt = "2026-12-08T19:00:01Z";
    expect(() => buildBoard(i, history, config())).toThrow(/spy.*readAt/);
  });
});

describe("staleness is wired to the right rule (TA4)", () => {
  const at = (now: string) => {
    const i = input();
    i.now = now;
    return buildBoard(i, history, config());
  };

  it("daily series go stale after 2 trading days, on asOf", () => {
    expect(sig(at("2026-12-09T19:00:00Z"), "yield10").stale).toBe(false); // asOf Dec 7: Dec 8, 9
    expect(sig(at("2026-12-10T19:00:00Z"), "yield10").stale).toBe(true);
    expect(sig(at("2026-12-09T19:00:00Z"), "brent").stale).toBe(true); // asOf Dec 4: Dec 7, 8, 9
  });

  it("monthly series follow the release calendar, not the daily rule", () => {
    // cpi asOf Oct 1 is 68 days old yet fresh until the Dec 10 release is 2 trading days past
    expect(sig(at("2026-12-08T19:00:00Z"), "cpi").stale).toBe(false);
    expect(sig(at("2026-12-14T19:00:00Z"), "cpi").stale).toBe(false);
    expect(sig(at("2026-12-16T19:00:00Z"), "cpi").stale).toBe(true);
    // jobs asOf Nov 1 is the print released Dec 4; it only goes stale once the Jan 8 release is 3 trading days past
    expect(sig(at("2026-12-09T19:00:00Z"), "jobs").stale).toBe(false);
    expect(sig(at("2027-01-12T19:00:00Z"), "jobs").stale).toBe(false);
    expect(sig(at("2027-01-13T19:00:00Z"), "jobs").stale).toBe(true);
  });

  it("human signals go stale from readAt + 7 days", () => {
    expect(sig(at("2026-12-14T21:59:59Z"), "spy").stale).toBe(false);
    expect(sig(at("2026-12-14T22:00:00Z"), "spy").stale).toBe(true);
  });

  it("event tiles are fresh with a next date and stale on Date TBA", () => {
    expect(sig(at("2026-12-08T19:00:00Z"), "fomc").stale).toBe(false);
    const i = input();
    i.now = "2027-12-20T19:00:00Z"; // past the last listed FOMC date
    const b = buildBoard(i, history, config({ mode: "fixture" }));
    expect(sig(b, "fomc")).toMatchObject({ display: scoring.noNextEvent, stale: true, nextEventAt: null });
  });
});

describe("calendar expiry (CR3, SF3)", () => {
  const holidaysOf = (expires: string) => HolidaysConfig.parse({ ...holidays, expires });
  const eventsOf = (verifiedAt: string) => EventsConfig.parse({ ...events, verifiedAt });
  const NOW = "2026-12-08T19:00:00Z";

  it("reports nothing for current calendars", () => {
    expect(calendarProblems(config(), NOW)).toEqual([]);
  });
  it("the holiday list is expired the day after `expires`, not on it", () => {
    expect(calendarProblems(config({ holidays: holidaysOf("2026-12-08") }), NOW)).toEqual([]);
    expect(calendarProblems(config({ holidays: holidaysOf("2026-12-07") }), NOW)[0]).toMatch(/holidays\.json expired on 2026-12-07/);
  });
  it("the events list is expired when verifiedAt is older than the configured limit", () => {
    const max = engineTuning.eventsVerifiedMaxAgeDays;
    const day = (back: number) => new Date(Date.UTC(2026, 11, 8) - back * 86_400_000).toISOString().slice(0, 10);
    expect(calendarProblems(config({ events: eventsOf(day(max)) }), NOW)).toEqual([]);
    expect(calendarProblems(config({ events: eventsOf(day(max + 1)) }), NOW)[0]).toMatch(/last verified/);
  });
  it("live mode throws on an expired calendar; fixture mode replays it", () => {
    const stale = config({ holidays: holidaysOf("2026-12-07") });
    expect(() => buildBoard(input(), history, { ...stale, mode: "live" })).toThrow(/holidays\.json expired/);
    expect(() => buildBoard(input(), history, { ...stale, mode: "fixture" })).not.toThrow();
  });
  it("live mode builds the Dec 8 board when the calendars are current", () => {
    expect(buildBoard(input(), history, config({ mode: "live" })).index).toBe(46);
  });
});

describe("tuning moves the board without code changes", () => {
  it("a retuned verdict threshold changes the label", () => {
    const s = structuredClone(scoring);
    s.verdict.thresholds.moderateMargin = 4; // 2 + 3 ≥ 2 + 4 is false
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

describe("never-read signals (D1: left out of the index and the counts)", () => {
  it("a FRED signal with no reading and no override is left out, not scored as 0", () => {
    const i = input();
    i.readings.realYield = null;
    const b = buildBoard(i, history, config());
    expect(sig(b, "realYield")).toMatchObject({
      value: null, spark: null, asOf: null, stale: true, score: null, status: "neutral", override: null,
      display: site.evidence.notReadYet, note: scoring.missing.note,
      source: { kind: "fred", name: "FRED DFII10", url: "https://fred.stlouisfed.org/series/DFII10" },
    });
    expect(b.index).toBe(50); // (0 / 8500 + 2) / 4 → 50 (realYield −1500 leaves)
    expect(b.verdict.counts).toEqual({ bullish: 2, improving: 3, pending: 2, bearish: 1, neutral: 1 });
    expect(() => Latest.parse(b)).not.toThrow();
  });

  it("an absent reading is treated the same as null", () => {
    const i = input();
    delete i.readings.brent;
    expect(sig(buildBoard(i, history, config()), "brent")).toMatchObject({ stale: true, value: null, score: null, status: "neutral" });
  });

  it("a never-read signal inside the event window is neutral, not pending", () => {
    const i = input();
    i.readings.cpi = null; // cpi is affected by the Dec 10 release
    expect(sig(buildBoard(i, history, config()), "cpi").status).toBe("neutral");
  });

  it("a null human reading is left out and shows the not-read text with the chart link", () => {
    const i = input();
    i.human.spy = null;
    const b = buildBoard(i, history, config());
    expect(sig(b, "spy")).toMatchObject({
      score: null, status: "neutral", stale: true, asOf: null, value: null, spark: null, display: site.evidence.notReadYet,
      source: { kind: "human", name: "Read by a human", url: null, readAt: null, expiresAt: null },
    });
    expect(b.index).toBe(41); // (−3000 / 8500 + 2) / 4 → 41.2
    expect(b.verdict.counts).toEqual({ bullish: 1, improving: 3, pending: 2, bearish: 2, neutral: 1 });
    expect(() => Latest.parse(b)).not.toThrow();
  });

  it("all three human signals unread still builds from the FRED signals", () => {
    const i = input();
    i.human = { spy: null, aiTrade: null, hySpread: null };
    const b = buildBoard(i, history, config());
    expect(b.index).toBeGreaterThanOrEqual(0);
    expect(Object.values(b.verdict.counts).reduce((a, n) => a + n, 0)).toBe(7); // six FRED signals and jobs
  });

  it("with no scored signal at all the build fails", () => {
    const i = input();
    i.readings = {};
    i.human = { spy: null, aiTrade: null, hySpread: null };
    expect(() => buildBoard(i, history, config())).toThrow(/no scored signal/);
  });

  it("a human signal needs no config url: a reading brings its own link", () => {
    expect(sig(buildBoard(input(), history, config()), "spy").source).toMatchObject({ url: human.spy!.link });
  });

  it("a missing config url throws for fred and calendar tiles (H1)", () => {
    const noUrl = (id: string): SignalConfig[] =>
      signals.map((s) => (s.id === id ? { ...s, source: { name: s.source.name } } : s));
    for (const id of ["fomc", "yield10"]) {
      expect(() => buildBoard(input(), history, config({ signals: noUrl(id) })), id).toThrow(new RegExp(`${id}.*source\\.url`));
    }
  });
});

describe("today's board under v2 (Dec 8–10 data)", () => {
  it("fedPath 3.3 hikes, CPI 0, real yield 2.88, breakevens 2.13, Brent 101.36, SPY 0, AI −2, HY +1 → index 40", () => {
    const i = input();
    const r = i.readings;
    r.fedPath!.value = 3.3;
    r.cpi!.value = 3.7;
    r.cpi!.inputs = { yoy: 3.7, yoyPrev: 3.8, yoyPrev2: 3.9 };
    r.realYield!.value = 2.88;
    r.breakeven10!.value = 2.13;
    r.brent!.value = 101.36;
    i.human.spy!.score = 0;
    i.human.aiTrade!.score = -2;
    i.human.hySpread!.score = 1;
    const b = buildBoard(i, history, config());
    const scores = Object.fromEntries(b.signals.map((s) => [s.id, s.score]));
    expect(scores).toMatchObject({
      fedPath: -1, cpi: 0, yield10: 0, realYield: -1, breakeven10: 1, brent: -1, spy: 0, aiTrade: -2, hySpread: 1,
    });
    // Σ score × bp = −1500 + 0 − 1500 + 1000 − 1000 + 0 − 2000 + 1000 = −4000 → −0.40 → (−0.40 + 2) / 4 = 40
    expect(b.index).toBe(40);
  });
});

describe("scoringSince: boards saved under older weights are not history (v2 cutover)", () => {
  const SINCE = "2026-12-08T00:00:00Z";
  const live = (h: typeof history, since = SINCE) =>
    buildBoard(input(), h, config({ mode: "live", tuning: { ...engineTuning, scoringSince: since } }));
  const entry = (asOf: string, index: number, brent: string) =>
    History.parse([
      {
        asOf, index, zone: "tabs-open",
        counts: { bullish: 0, improving: 0, pending: 0, bearish: 0, neutral: 0 },
        signals: [{ id: "brent", score: 0, status: brent }],
      },
    ])[0];

  it("live shape: brent neutral before the cutover, bearish today, gives no lastFlip, delta1d or trend20d", () => {
    const i = input();
    i.readings.brent!.value = 101.36;
    const old = History.parse([entry("2026-12-07T15:00:00Z", 43, "neutral"), entry("2026-11-09T19:00:00Z", 39, "neutral")]);
    const b = buildBoard(i, old, config({ mode: "live", tuning: { ...engineTuning, scoringSince: SINCE } }));
    expect(sig(b, "brent").status).toBe("bearish");
    expect(b.lastFlip).toBeNull();
    expect(b.delta1d).toBeNull();
    expect(b.trend20d).toBeNull(); // short history: verdict falls through to the non-confirmed rows
    expect(b.verdict.label).not.toBe(scoring.verdict.labels.confirmed);
  });

  it("without the cutover the same history would show the fake flip and a delta", () => {
    const i = input();
    i.readings.brent!.value = 101.36;
    const old = History.parse([entry("2026-12-07T15:00:00Z", 43, "neutral")]);
    const b = buildBoard(i, old, config({ mode: "live", tuning: { ...engineTuning, scoringSince: "2026-01-01T00:00:00Z" } }));
    expect(b.lastFlip?.signalId).toBe("brent");
    expect(b.delta1d).not.toBeNull();
  });

  it("trend20d ignores pre-cutover entries and uses post-cutover ones", () => {
    const h = History.parse([entry("2026-11-09T19:00:00Z", 39, "neutral")]);
    expect(live(h).trend20d).toBeNull();
    expect(live(h, "2026-11-01T00:00:00Z").trend20d).toBe(7);
  });

  it("a real scored flip after the cutover is still found", () => {
    const i = input();
    i.readings.brent!.value = 101.36;
    const h = History.parse([entry("2026-12-07T15:00:00Z", 43, "neutral"), entry("2026-12-08T10:00:00Z", 44, "neutral")]);
    const b = buildBoard(i, h, config({ mode: "live", tuning: { ...engineTuning, scoringSince: SINCE } }));
    expect(b.lastFlip).toEqual({ signalId: "brent", from: "neutral", to: "bearish", at: "2026-12-08" });
  });

  it("fixture mode replays its own history untouched", () => {
    const b = buildBoard(input(), history, config({ tuning: { ...engineTuning, scoringSince: "2030-01-01T00:00:00Z" } }));
    expect(b.trend20d).toBe(7);
  });
});
