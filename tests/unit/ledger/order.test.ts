import { describe, expect, it } from "vitest";
import raw from "@/data/latest.json";
import { signals as configs } from "@/config/signals.config";
import { site } from "@/config/site";
import { Latest } from "@/lib/schema";
import { ORDER_MODES, compareByWeight, groupSignals, orderByWeight } from "@/components/evidence-model";

const board = Latest.parse(raw);
const ctx = { copy: site.evidence, boardAsOf: board.asOf };
const WEIGHT_ORDER = [
  "fedPath", "cpi", "realYield", "spy", "breakeven10", "brent", "aiTrade", "hySpread", "yield10", "jobs", "fomc", "cpiDate",
];

describe("orderByWeight", () => {
  const cards = orderByWeight(board.signals, configs, ctx);
  it("puts the Dec 8 board in weight order", () => {
    expect(cards.map((c) => c.signal.id)).toEqual(WEIGHT_ORDER);
  });
  it("numbers globalIndex 0..11 in that order, so the first 4 are the heaviest", () => {
    expect(cards.map((c) => c.globalIndex)).toEqual(Array.from({ length: 12 }, (_, i) => i));
    expect(cards.filter((c) => c.globalIndex < 4).map((c) => c.signal.id)).toEqual(["fedPath", "cpi", "realYield", "spy"]);
  });
  it("gives each card a weight rank that groupSignals keeps, whatever the mode (CR1)", () => {
    expect(cards.map((c) => c.weightRank)).toEqual(Array.from({ length: 12 }, (_, i) => i));
    const grouped = groupSignals(board.signals, configs, ctx).flatMap((g) => g.cards);
    for (const g of grouped) expect(g.weightRank).toBe(WEIGHT_ORDER.indexOf(g.signal.id));
  });
  it("exports the order modes (TD3)", () => {
    expect(ORDER_MODES).toEqual(["weight", "trend"]);
  });
  it("puts every weight-0 tile after every weighted one", () => {
    const firstZero = cards.findIndex((c) => c.config.weightBp === 0);
    expect(cards.slice(firstZero).every((c) => c.config.weightBp === 0)).toBe(true);
    expect(cards.slice(0, firstZero).every((c) => c.config.weightBp > 0)).toBe(true);
  });
  it("breaks ties by config order and follows a swap", () => {
    const swapped = [...configs];
    const a = swapped.findIndex((c) => c.id === "fedPath");
    const b = swapped.findIndex((c) => c.id === "cpi");
    [swapped[a], swapped[b]] = [swapped[b], swapped[a]];
    expect(orderByWeight(board.signals, swapped, ctx).slice(0, 3).map((c) => c.signal.id)).toEqual(["cpi", "fedPath", "realYield"]);
  });
  it("builds the same card as groupSignals for the same signal", () => {
    const grouped = groupSignals(board.signals, configs, ctx).flatMap((g) => g.cards);
    for (const c of cards) {
      const g = grouped.find((x) => x.signal.id === c.signal.id)!;
      expect({ ...c, globalIndex: 0 }).toEqual({ ...g, globalIndex: 0 });
    }
  });
});

describe("compareByWeight", () => {
  it("sorts heavier first, then config order", () => {
    const cmp = compareByWeight(configs);
    expect(cmp("spy", "yield10")).toBeLessThan(0);
    expect(cmp("yield10", "spy")).toBeGreaterThan(0);
    expect(cmp("fedPath", "cpi")).toBeLessThan(0);
    expect(cmp("cpi", "cpi")).toBe(0);
  });
});

describe("groupSignals is unchanged", () => {
  it("keeps the spec 003 grouping 2/3/4/2 (+1 neutral, the context-only 10-yr) and index order", () => {
    const groups = groupSignals(board.signals, configs, ctx);
    expect(groups.map((g) => [g.status, g.cards.length])).toEqual([
      ["bullish", 2], ["improving", 3], ["pending", 4], ["bearish", 2], ["neutral", 1],
    ]);
    expect(groups.flatMap((g) => g.cards.map((c) => c.globalIndex))).toEqual(Array.from({ length: 12 }, (_, i) => i));
  });
});
