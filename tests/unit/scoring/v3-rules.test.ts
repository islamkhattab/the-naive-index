/** v3 scoring rules (2026-12-31): breakevens capped at +1, CPI above 3.5% bears unless it fell two prints. */
import { describe, expect, it } from "vitest";
import { signals } from "@/config/signals.config";
import type { SignalConfig } from "@/lib/schema";
import { indexFromScores, scoreSignal } from "@/lib/score";

const byId = (id: string) => signals.find((s) => s.id === id) as SignalConfig;
const cpi = (yoy: number, yoyPrev: number, yoyPrev2: number) => scoreSignal(byId("cpi"), { yoy, yoyPrev, yoyPrev2 });

describe("cpi v3 boundaries", () => {
  it.each([
    ["3.5, not falling", 3.5, 3.5, 3.4, 0],
    ["3.6 flat", 3.6, 3.6, 3.6, -1],
    ["3.6 after two falling prints", 3.6, 3.7, 3.8, 0],
    ["4.1 after two falling prints (not +1)", 4.1, 4.2, 4.3, 0],
    ["4.1 rising", 4.1, 4.0, 3.9, -1],
    ["5.1 rising", 5.1, 5.0, 4.9, -2],
    ["2.9 falling twice", 2.9, 3.0, 3.1, 1],
    ["2.4 falling twice", 2.4, 2.5, 2.6, 2],
  ])("%s", (_name, yoy, prev, prev2, want) => {
    expect(cpi(yoy, prev, prev2)).toBe(want);
  });
});

describe("breakeven10 v3 boundaries (capped at +1)", () => {
  it.each([
    [1.99, -1], [2.0, 1], [2.15, 1], [2.16, 1], [2.25, 1], [2.3, 1], [2.31, 0],
  ])("%s", (value, want) => {
    expect(scoreSignal(byId("breakeven10"), { value })).toBe(want);
  });

  it("has no +2 band", () => {
    const s = byId("breakeven10").scoring;
    expect(s.kind === "bands" && Math.max(...s.bands.map((b) => b.score))).toBe(1);
  });
});

describe("the 2026-12-31 live inputs", () => {
  const scores = {
    fedPath: scoreSignal(byId("fedPath"), { hikes: 2.4 }),
    cpi: cpi(3.7, 3.7, 3.4),
    realYield: scoreSignal(byId("realYield"), { value: 2.89 }),
    breakeven10: scoreSignal(byId("breakeven10"), { value: 2.16 }),
    brent: scoreSignal(byId("brent"), { value: 88.09 }),
    aiTrade: 0,
    hySpread: 1,
  };
  const index = (spy: number) =>
    indexFromScores(
      Object.entries({ ...scores, spy }).map(([id, score]) => ({ score, weightBp: byId(id).weightBp })),
    );

  it("scores each FRED signal", () => {
    expect(scores).toMatchObject({ fedPath: 0, cpi: -1, realYield: -1, breakeven10: 1, brent: 1 });
  });
  it("is 54 with spy +1 and 50 with spy 0", () => {
    expect(index(1)).toBe(54);
    expect(index(0)).toBe(50);
  });
});
