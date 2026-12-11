import { describe, expect, it } from "vitest";
import raw from "@/data/latest.json";
import { signals as configs } from "@/config/signals.config";
import { site } from "@/config/site";
import { Latest } from "@/lib/schema";
import {
  STATUS_ORDER,
  allStale,
  bullThreshold,
  configFor,
  fill,
  formatCountdown,
  formatDate,
  formatDateTimeET,
  groupSignals,
  isUnread,
  orderByWeight,
  tiltFor,
  weightLabel,
} from "@/components/evidence-model";

const board = Latest.parse(raw);
const copy = site.evidence;
const cfg = (id: string) => configs.find((c) => c.id === id)!;
const sig = (id: string) => board.signals.find((s) => s.id === id)!;

describe("configFor", () => {
  it("returns the config entry", () => {
    expect(configFor("yield10", configs).label).toBe("10Y yield");
  });
  it("throws naming the id when missing", () => {
    expect(() => configFor("nope", configs)).toThrow(/nope/);
  });
});

describe("groupSignals", () => {
  const groups = groupSignals(board.signals, configs, { copy, boardAsOf: board.asOf });
  it("orders groups by STATUS_ORDER and drops empty ones", () => {
    expect(STATUS_ORDER).toEqual(["bullish", "improving", "pending", "bearish", "neutral"]);
    expect(groups.map((g) => g.status)).toEqual(["bullish", "improving", "pending", "bearish", "neutral"]);
  });
  it("counts cards per group and fills the heading", () => {
    expect(groups.map((g) => g.cards.length)).toEqual([2, 3, 4, 2, 1]); // v2: the context-only 10-yr is the one Neutral card
    expect(groups[0].heading).toBe("Bullish · 2");
    expect(groups[3].heading).toBe("Bearish · 2");
    expect(groups[4].heading).toBe("Neutral · 1");
  });
  it("keeps config order inside a group", () => {
    const ids = groups[2].cards.map((c) => c.signal.id);
    expect(ids).toEqual(["fedPath", "cpi", "fomc", "cpiDate"]);
  });
  it("assigns a running globalIndex", () => {
    const idx = groups.flatMap((g) => g.cards.map((c) => c.globalIndex));
    expect(idx).toEqual([...Array(12).keys()]);
  });
  it("builds the card view model", () => {
    const all = groups.flatMap((g) => g.cards);
    const y = all.find((c) => c.signal.id === "yield10")!;
    expect(y.variant).toBe("data");
    expect(y.weightLabel).toBe("CONTEXT ONLY");
    expect(y.asOfLabel).toBe("Dec 7");
    expect(y.threshold).toBe(4.5);
    expect(y.countdown).toBeNull();
    const spy = all.find((c) => c.signal.id === "spy")!;
    expect(spy.variant).toBe("human");
    expect(spy.readAtLabel).toBe("Dec 7");
    expect(spy.expiresLabel).toBe("Dec 14");
    expect(spy.threshold).toBeNull();
    const fomc = all.find((c) => c.signal.id === "fomc")!;
    expect(fomc.variant).toBe("event");
    expect(fomc.countdown).toBe("in 1 day, 0 h");
    expect(fomc.weightLabel).toBe("EVENT");
  });
  it("throws on a signal without config", () => {
    const bad = [{ ...sig("jobs"), id: "ghost" as never }];
    expect(() => groupSignals(bad, configs, { copy, boardAsOf: board.asOf })).toThrow(/ghost/);
  });
});

describe("tiltFor", () => {
  it("is deterministic", () => {
    expect(tiltFor("brent", 2.5)).toBe(tiltFor("brent", 2.5));
  });
  it("stays within the max in 0.5 steps", () => {
    for (const c of configs) {
      const t = tiltFor(c.id, 2.5);
      expect(Math.abs(t)).toBeLessThanOrEqual(2.5);
      expect(Number.isInteger(t * 2)).toBe(true);
    }
  });
  it("varies between ids", () => {
    expect(new Set(configs.map((c) => tiltFor(c.id, 2.5))).size).toBeGreaterThan(2);
  });
});

describe("weightLabel", () => {
  it("scored, context, event", () => {
    expect(weightLabel(sig("fedPath"), cfg("fedPath"), copy)).toBe("WEIGHT 15%");
    expect(weightLabel(sig("jobs"), cfg("jobs"), copy)).toBe("CONTEXT ONLY");
    expect(weightLabel(sig("fomc"), cfg("fomc"), copy)).toBe("EVENT");
  });
});

describe("dates", () => {
  it("formats date-only strings without shifting zones", () => {
    expect(formatDate("2026-12-07")).toBe("Dec 7");
    expect(formatDate("2026-01-01")).toBe("Jan 1");
  });
  it("formats datetimes in New York", () => {
    expect(formatDateTimeET("2026-12-14T22:00:00Z")).toBe("Dec 14");
    expect(formatDateTimeET("2026-12-15T02:00:00Z")).toBe("Dec 14");
  });
});

describe("formatCountdown", () => {
  const f = (a: string, b: string) => formatCountdown(a, b, copy.countdown);
  it("days and hours", () => {
    expect(f("2026-12-08T19:00:00Z", "2026-12-09T19:00:00Z")).toBe("in 1 day, 0 h");
    expect(f("2026-12-08T19:00:00Z", "2026-12-10T13:30:00Z")).toBe("in 1 day, 18 h");
    expect(f("2026-12-08T19:00:00Z", "2026-12-11T19:00:00Z")).toBe("in 3 days, 0 h");
  });
  it("hours, minutes, now", () => {
    expect(f("2026-12-08T19:00:00Z", "2026-12-09T00:00:00Z")).toBe("in 5 h");
    expect(f("2026-12-08T19:00:00Z", "2026-12-08T19:12:00Z")).toBe("in 12 min");
    expect(f("2026-12-08T19:00:00Z", "2026-12-08T19:00:00Z")).toBe("now");
    expect(f("2026-12-08T19:00:00Z", "2026-12-08T18:00:00Z")).toBe("already happened");
  });
});

describe("bullThreshold", () => {
  const th = (id: string) => {
    const s = sig(id);
    const last = s.spark ? s.spark[s.spark.length - 1] : null;
    return bullThreshold(cfg(id).scoring, last);
  };
  it("matches the fixture expectations", () => {
    expect(th("yield10")).toBe(4.5);
    expect(th("realYield")).toBe(2.0);
    expect(th("brent")).toBe(90);
    expect(th("cpi")).toBe(3.0);
    expect(th("fedPath")).toBe(0.5);
    expect(th("breakeven10")).toBe(2.0);
    expect(th("jobs")).toBe(100);
  });
  it("is null for human and event", () => {
    expect(bullThreshold(cfg("spy").scoring, null)).toBeNull();
    expect(bullThreshold(cfg("fomc").scoring, null)).toBeNull();
  });
  it("picks the edge nearest the latest value", () => {
    expect(bullThreshold(cfg("breakeven10").scoring, 2.28)).toBe(2.3);
  });
});

describe("fill", () => {
  it("interpolates {name}", () => {
    expect(fill("{status} · {count}", { status: "Bullish", count: 2 })).toBe("Bullish · 2");
    expect(fill("no vars", {})).toBe("no vars");
  });
  it("throws on a missing variable", () => {
    expect(() => fill("{a} {b}", { a: 1 })).toThrow(/b/);
  });
});

describe("allStale", () => {
  it("needs at least one signal and all stale", () => {
    expect(allStale([])).toBe(false);
    expect(allStale(board.signals)).toBe(false);
    expect(allStale(board.signals.map((s) => ({ ...s, stale: true })))).toBe(true);
    expect(allStale([{ ...sig("jobs"), stale: true }, sig("cpi")])).toBe(false);
  });
  it("counts a never-read signal (asOf null) as stale", () => {
    expect(allStale([{ ...sig("jobs"), asOf: null, stale: false }])).toBe(true);
  });
});

describe("unread tiles are not Neutral (UAT 2026-12-10)", () => {
  const unreadSpy = {
    ...sig("spy"),
    asOf: null,
    stale: true,
    score: null,
    status: "neutral" as const,
    source: { kind: "human" as const, name: "Read by a human", url: "", readAt: null, expiresAt: null },
  };
  const ctx = { copy, boardAsOf: board.asOf };
  const withUnread = board.signals.map((s) => (s.id === "spy" ? unreadSpy : s));

  it("isUnread is true for a never-read scored or context tile, false for a read one", () => {
    expect(isUnread(unreadSpy)).toBe(true);
    expect(isUnread(sig("spy"))).toBe(false);
  });
  it("event tiles keep their behaviour even with no asOf", () => {
    const event = board.signals.find((s) => s.kind === "event")!;
    expect(event).toBeDefined();
    expect(isUnread({ ...event, asOf: null })).toBe(false);
    const card = orderByWeight([{ ...event, asOf: null }], configs, ctx)[0];
    expect(card.unread).toBe(false);
  });
  it("the card flags unread, in weight order", () => {
    const byWeight = orderByWeight(withUnread, configs, ctx);
    expect(byWeight.filter((c) => c.unread).map((c) => c.signal.id)).toEqual(["spy"]);
  });
  it("trend grouping puts unread cards in their own 'Not read yet' group, never in Neutral", () => {
    const groups = groupSignals(withUnread, configs, ctx);
    const unread = groups.filter((g) => g.unread);
    expect(unread).toHaveLength(1);
    expect(unread[0].heading).toBe("Not read yet · 1");
    expect(unread[0].cards.map((c) => c.signal.id)).toEqual(["spy"]);
    // the Neutral group holds only the read 10-yr context card, never the unread tile
    expect(groups.find((g) => g.status === "neutral" && !g.unread)?.cards.map((c) => c.signal.id)).toEqual(["yield10"]);
    expect(groups[groups.length - 1].unread).toBe(true);
  });
  it("the stamp word for an unread tile comes from config and is not NEUTRAL", () => {
    expect(copy.unreadStamp).toBe("NOT READ YET");
    expect(copy.unreadStamp).not.toBe(copy.statusWord.neutral);
  });
});

describe("never-read signals (nullable asOf)", () => {
  it("gives null labels without crashing", () => {
    const spy = {
      ...sig("spy"),
      asOf: null,
      stale: true,
      source: { kind: "human" as const, name: "Read by a human", url: "https://example.com/c", readAt: null, expiresAt: null },
    };
    const card = groupSignals([spy], configs, { copy, boardAsOf: board.asOf })[0].cards[0];
    expect(card.asOfLabel).toBeNull();
    expect(card.readAtLabel).toBeNull();
    expect(card.expiresLabel).toBeNull();
    expect(copy.notReadYet).toBe("Not read yet");
  });
});
