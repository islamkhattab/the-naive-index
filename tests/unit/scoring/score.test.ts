import { describe, expect, it } from "vitest";
import { signals } from "@/config/signals.config";
import { zones } from "@/config/zones";
import type { Band, SignalConfig } from "@/lib/schema";
import { bullRegion, distanceToBull, indexFromScores, scoreSignal, zoneFor } from "@/lib/score";

const byId = (id: string) => signals.find((s) => s.id === id) as SignalConfig;
const EPS = 0.0001;

type BandSignal = SignalConfig & { scoring: { kind: "bands"; input: string; bands: Band[] } };
const bandSignals = signals.filter((s) => s.scoring.kind === "bands") as BandSignal[];

describe("scoreSignal: every band edge scores as the config states", () => {
  for (const cfg of bandSignals) {
    const { input, bands } = cfg.scoring;
    const sorted = [...bands].sort((a, b) => (a.min ?? -Infinity) - (b.min ?? -Infinity));
    it(`${cfg.id}: ${sorted.length - 1} edges`, () => {
      for (let i = 0; i < sorted.length - 1; i++) {
        const lower = sorted[i];
        const upper = sorted[i + 1];
        const edge = lower.max as number;
        const at = lower.maxInclusive ? lower.score : upper.score;
        expect(scoreSignal(cfg, { [input]: edge }), `${cfg.id} at ${edge}`).toBe(at);
        expect(scoreSignal(cfg, { [input]: edge - EPS }), `${cfg.id} at ${edge}-`).toBe(lower.score);
        expect(scoreSignal(cfg, { [input]: edge + EPS }), `${cfg.id} at ${edge}+`).toBe(upper.score);
      }
    });
    it(`${cfg.id}: far ends`, () => {
      expect(scoreSignal(cfg, { [input]: -1e9 })).toBe(sorted[0].score);
      expect(scoreSignal(cfg, { [input]: 1e9 })).toBe(sorted[sorted.length - 1].score);
    });
  }

  it("scores the Dec 8 values", () => {
    expect(scoreSignal(byId("fedPath"), { hikes: 1.5 })).toBe(0);
    expect(scoreSignal(byId("breakeven10"), { value: 2.05 })).toBe(1);
    expect(scoreSignal(byId("realYield"), { value: 2.9 })).toBe(-1);
    expect(scoreSignal(byId("brent"), { value: 91 })).toBe(0);
  });

  it("rejects a missing input", () => {
    expect(() => scoreSignal(byId("realYield"), {})).toThrow(/value/);
    expect(() => scoreSignal(byId("yield10"), { value: 5.03 })).toThrow(/context/); // v2: the 10-yr is not scored
  });
});

// TA1: the spec table (specs/001-scoring-engine/spec.md, "Starting band and rule tables") typed out by hand, so a
// config edit that moves an edge fails here instead of being echoed back by a test that reads the same config.
describe("scoreSignal: the literal edges of the spec table", () => {
  const table: Record<string, Array<[number, number]>> = {
    fedPath: [[-3, 2], [-2, 2], [-1.99, 1], [0.5, 1], [0.51, 0], [2.99, 0], [3, -1], [3.99, -1], [4, -2], [6, -2]],
    breakeven10: [
      [2.09, 1], [2.1, 1], [2.149, 1], [2.15, 1], [2.25, 1], [2.26, 1], [2.3, 1], [2.31, 0], [2.6, 0], [2.61, -1], [2.8, -1], [2.81, -2],
      [2.0, 1], [1.99, -1], [1.75, -1], [1.74, -2],
    ],
    realYield: [[1.49, 2], [1.5, 1], [1.99, 1], [2.0, 0], [2.5, 0], [2.51, -1], [3.0, -1], [3.01, -2]],
    brent: [[74.99, 2], [75, 1], [89.99, 1], [90, 0], [94.99, 0], [95, -1], [105.01, -1], [120, -1], [120.01, -2]],
  };
  const inputName = (id: string) => (id === "fedPath" ? "hikes" : "value");
  for (const [id, rows] of Object.entries(table)) {
    it(`${id}: ${rows.length} literal points`, () => {
      for (const [x, want] of rows) expect(scoreSignal(byId(id), { [inputName(id)]: x }), `${id} at ${x}`).toBe(want);
    });
  }
});

describe("scoreSignal: cpi edges and flat prints (TA2)", () => {
  const cpi = byId("cpi");
  const s = (yoy: number, yoyPrev: number, yoyPrev2: number) => scoreSignal(cpi, { yoy, yoyPrev, yoyPrev2 });

  it("scores the yoy thresholds on the side the spec table states", () => {
    expect(s(2.49, 2.6, 2.7)).toBe(2); // < 2.5 and falling 2 prints
    expect(s(2.5, 2.6, 2.7)).toBe(1); // 2.5 itself is not < 2.5
    expect(s(2.99, 3.1, 3.2)).toBe(1);
    expect(s(3.0, 3.1, 3.2)).toBe(0); // 3.0 itself is not < 3.0
    expect(s(3.5, 3.4, 3.3)).toBe(0); // 3.5 itself is not > 3.5
    expect(s(3.51, 3.4, 3.3)).toBe(-1);
    expect(s(5.0, 4.9, 4.8)).toBe(-1); // 5.0 itself is not > 5.0
    expect(s(5.01, 4.9, 4.8)).toBe(-2);
  });

  it("a flat print is neither falling nor rising", () => {
    expect(s(2.4, 2.4, 2.5)).toBe(0); // flat on the newest pair
    expect(s(2.4, 2.5, 2.5)).toBe(0); // falling once, flat before that
    expect(s(2.8, 2.8, 2.8)).toBe(0);
    expect(s(4.5, 4.5, 4.4)).toBe(-1); // v3: above 3.5 and not fallen twice
    expect(s(5.5, 5.5, 5.0)).toBe(-1); // above 5 but not rising, so not -2
  });

  it("rejects a missing print", () => {
    expect(() => scoreSignal(cpi, { yoy: 2.4, yoyPrev: 2.5 })).toThrow(/yoyPrev2/);
  });
});

describe("scoreSignal: cpi rules", () => {
  const cpi = byId("cpi");
  const s = (yoy: number, yoyPrev: number, yoyPrev2: number) => scoreSignal(cpi, { yoy, yoyPrev, yoyPrev2 });

  it("scores each rule row", () => {
    expect(s(2.3, 2.4, 2.5)).toBe(2);
    expect(s(2.8, 2.9, 3.0)).toBe(1);
    expect(s(5.2, 5.0, 4.8)).toBe(-2);
    expect(s(4.3, 4.1, 4.0)).toBe(-1);
    expect(s(3.5, 3.6, 3.7)).toBe(0);
  });

  it("needs two falling prints for the bullish rows", () => {
    expect(s(2.8, 2.9, 2.8)).toBe(0); // fell once, then rose before that
    expect(s(2.8, 2.7, 2.6)).toBe(0); // rising
  });

  it("bears above 3.5 unless it fell two prints in a row", () => {
    expect(s(4.5, 4.6, 4.7)).toBe(0); // above 3.5 but fell twice
    expect(s(4.5, 4.6, 4.5)).toBe(-1); // fell only once
    expect(s(4.1, 4.0, 3.9)).toBe(-1); // Dec 8
  });

  it("falls to the catch-all", () => {
    expect(s(3.2, 3.2, 3.2)).toBe(0);
  });
});

describe("scoreSignal: unsupported kinds", () => {
  it("throws for human, context and event signals", () => {
    expect(() => scoreSignal(byId("spy"), {})).toThrow();
    expect(() => scoreSignal(byId("jobs"), { value: 100 })).toThrow();
    expect(() => scoreSignal(byId("fomc"), {})).toThrow();
  });
});

describe("indexFromScores (integer basis points, half up)", () => {
  const all = (score: number) => signals.filter((s) => s.weightBp > 0).map((s) => ({ score, weightBp: s.weightBp }));

  it("matches the PRD cases", () => {
    expect(indexFromScores([{ score: -1, weightBp: 1000 }, { score: -1, weightBp: 1000 }, { score: 0, weightBp: 8000 }])).toBe(45);
    expect(indexFromScores([{ score: 1, weightBp: 1000 }, { score: 0, weightBp: 9000 }])).toBe(53);
    expect(indexFromScores([{ score: -1, weightBp: 1000 }, { score: 0, weightBp: 9000 }])).toBe(48);
  });

  it("covers the full range", () => {
    expect(indexFromScores(all(-2))).toBe(0);
    expect(indexFromScores(all(2))).toBe(100);
    expect(indexFromScores(all(0))).toBe(50);
  });

  it("never lets weight-0 entries move it", () => {
    const base = indexFromScores([{ score: 1, weightBp: 10000 }]);
    expect(indexFromScores([{ score: 1, weightBp: 10000 }, { score: -2, weightBp: 0 }])).toBe(base);
  });

  it("leaves out never-read signals (score null) and rescales the rest (D1)", () => {
    // yield10 −1 (1000 bp) never read: the other 9000 bp all score 0 → 50, not 53/48
    expect(indexFromScores([{ score: null, weightBp: 1000 }, { score: 0, weightBp: 9000 }])).toBe(50);
    // one signal left: its score decides alone. +1 → (1+2)/4 = 75
    expect(indexFromScores([{ score: null, weightBp: 5000 }, { score: 1, weightBp: 5000 }])).toBe(75);
    // rescaled: (−1·1000 + 1·3000) / 4000 = 0.5 → (0.5+2)/4 = 62.5 → 63 (half up)
    expect(indexFromScores([{ score: -1, weightBp: 1000 }, { score: 1, weightBp: 3000 }, { score: null, weightBp: 6000 }])).toBe(63);
  });

  it("matches the old formula when every signal has a value", () => {
    const items = all(1).map((i, n) => ({ ...i, score: (n % 5) - 2 }));
    const old = Math.floor((items.reduce((a, i) => a + i.score * i.weightBp, 0) + 20000 + 200) / 400);
    expect(indexFromScores(items)).toBe(old);
  });

  it("throws when no signal has a value", () => {
    expect(() => indexFromScores([])).toThrow(/no scored signal/);
    expect(() => indexFromScores([{ score: null, weightBp: 10000 }])).toThrow(/no scored signal/);
    expect(() => indexFromScores([{ score: 2, weightBp: 0 }])).toThrow(/no scored signal/);
  });

  it("computes the Dec 8 board as 46 (v2 weights)", () => {
    const scores = { fedPath: 0, cpi: -1, yield10: 0, breakeven10: 1, realYield: -1, brent: 0, spy: 1, aiTrade: -1, hySpread: 0, jobs: 0 };
    const items = signals
      .filter((s) => s.id in scores)
      .map((s) => ({ score: scores[s.id as keyof typeof scores], weightBp: s.weightBp }));
    expect(indexFromScores(items)).toBe(46);
  });
});

describe("zoneFor", () => {
  const id = (n: number) => zoneFor(n, zones).id;
  it("maps zone edges", () => {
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
  it("throws outside every zone", () => {
    expect(() => zoneFor(101, zones)).toThrow();
  });
});

describe("bullRegion and distanceToBull (research R1, R3)", () => {
  it("yield10 (context): the target range 3.5 to 4.5", () => {
    const y = byId("yield10");
    expect(distanceToBull(y, 4.2)).toBe(0);
    expect(distanceToBull(y, 5.03)).toBeCloseTo(0.53, 9);
    expect(distanceToBull(y, 4.8)).toBeCloseTo(0.3, 9);
    expect(bullRegion(y)).toEqual([{ min: 3.5, minInclusive: true, max: 4.5, maxInclusive: true }]);
  });

  it("breakeven10: two-sided [2.0, 2.3]", () => {
    const b = byId("breakeven10");
    expect(distanceToBull(b, 2.05)).toBe(0);
    expect(distanceToBull(b, 2.3)).toBe(0);
    expect(distanceToBull(b, 2.24)).toBe(0);
    expect(distanceToBull(b, 2.5)).toBeCloseTo(0.2, 9);
    expect(distanceToBull(b, 1.8)).toBeCloseTo(0.2, 9);
    expect(bullRegion(b)).toEqual([{ min: 2.0, minInclusive: true, max: 2.3, maxInclusive: true }]);
  });

  it("brent: below 90", () => {
    const b = byId("brent");
    expect(distanceToBull(b, 91)).toBe(1);
    expect(distanceToBull(b, 96)).toBe(6);
  });

  it("fedPath: at or below 0.5 hikes", () => {
    const f = byId("fedPath");
    expect(distanceToBull(f, 1.5)).toBe(1);
    expect(distanceToBull(f, 0.5)).toBe(0);
  });

  it("cpi: derived from the +1 rule (yoy < 3.0)", () => {
    const c = byId("cpi");
    expect(bullRegion(c)).toEqual([{ max: 3.0, maxInclusive: false }]);
    expect(distanceToBull(c, 4.1)).toBeCloseTo(1.1, 9);
  });

  it("jobs: the target range [100, 250]", () => {
    const j = byId("jobs");
    expect(bullRegion(j)).toEqual([{ min: 100, minInclusive: true, max: 250, maxInclusive: true }]);
    expect(distanceToBull(j, -6)).toBe(106);
    expect(distanceToBull(j, 300)).toBe(50);
    expect(distanceToBull(j, 150)).toBe(0);
  });

  it("throws for human and event signals", () => {
    expect(() => bullRegion(byId("spy"))).toThrow();
    expect(() => bullRegion(byId("fomc"))).toThrow();
  });
});

describe("bullRegion merges bull bands with the right inclusive edges (CR7)", () => {
  const withBands = (bands: Band[]): SignalConfig =>
    ({ ...byId("realYield"), scoring: { kind: "bands", input: "value", bands } }) as SignalConfig;
  const bull = (bands: Band[]) => bullRegion(withBands(bands));

  it("keeps an edge inclusive when either interval includes it", () => {
    const open: Band = { score: 1, min: 2, minInclusive: false, max: 3, maxInclusive: false };
    const closed: Band = { score: 2, min: 2, minInclusive: true, max: 3, maxInclusive: true };
    const want = [{ min: 2, minInclusive: true, max: 3, maxInclusive: true }];
    expect(bull([open, closed])).toEqual(want);
    expect(bull([closed, open])).toEqual(want);
  });

  it("joins intervals that touch at an included edge and splits them at an excluded one", () => {
    const a: Band = { score: 1, min: 1, minInclusive: true, max: 2, maxInclusive: true };
    const b: Band = { score: 2, min: 2, minInclusive: false, max: 3, maxInclusive: false };
    expect(bull([a, b])).toEqual([{ min: 1, minInclusive: true, max: 3, maxInclusive: false }]);
    const c: Band = { score: 1, min: 1, minInclusive: true, max: 2, maxInclusive: false };
    expect(bull([c, b])).toHaveLength(2);
  });

  it("a longer interval swallows a shorter one that ends inside it", () => {
    const long: Band = { score: 1, min: 0, minInclusive: true, max: 5, maxInclusive: false };
    const short: Band = { score: 2, min: 1, minInclusive: true, max: 2, maxInclusive: true };
    expect(bull([long, short])).toEqual([{ min: 0, minInclusive: true, max: 5, maxInclusive: false }]);
  });
});
