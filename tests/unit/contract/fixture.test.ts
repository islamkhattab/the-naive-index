/**
 * Contract checks (I0, hub-owned). These guard the Dec 8 fixture and config that every stream builds on.
 * They don't test lib/ (001 does that test-first); they check the fixture is internally consistent.
 */
import { describe, expect, it } from "vitest";
import fixture from "@/data/latest.json";
import human from "@/data/human.json";
import { signals } from "@/config/signals.config";
import { zones } from "@/config/zones";
import { HumanReading, HumanReadings, Latest, SignalConfig, ZoneConfig } from "@/lib/schema";

const board = Latest.parse(fixture);

describe("Dec 8 fixture (golden v2: 46, 47 Tabs Open; v1 = 45 in golden.test.ts)", () => {
  it("matches the PRD §7 contract", () => {
    expect(board.index).toBe(46);
    expect(board.zone).toBe("tabs-open");
    expect(board.verdict.label).toBe("Leaning bull-moderate, not confirmed");
    expect(board.verdict.counts).toEqual({ bullish: 2, improving: 3, pending: 2, bearish: 2, neutral: 1 });
    expect(board.trend20d).toBe(7);
  });

  it("counts equal the statuses of scored and context signals; event tiles are never counted", () => {
    const counted = board.signals.filter((s) => s.kind !== "event");
    const tally = { bullish: 0, improving: 0, pending: 0, bearish: 0, neutral: 0 };
    for (const s of counted) tally[s.status] += 1;
    expect(tally).toEqual(board.verdict.counts);
  });

  it("weighted scores give raw −0.15 and index 46", () => {
    const sumBp = board.signals.reduce((sum, s) => {
      const cfg = signals.find((c) => c.id === s.id)!;
      return sum + (s.score ?? 0) * cfg.weightBp;
    }, 0);
    expect(sumBp).toBe(-1500); // −0.15 in basis points
    expect(Math.round(((sumBp / 10000 + 2) / 4) * 100)).toBe(46);
  });

  it("zone matches the index", () => {
    const z = zones.find((z) => board.index >= z.min && board.index <= z.max);
    expect(z?.id).toBe(board.zone);
  });

  it("human-read signals carry no value or spark, only a chart link", () => {
    for (const s of board.signals.filter((s) => s.source.kind === "human")) {
      expect(s.value).toBeNull();
      expect(s.spark).toBeNull();
      expect(["spy", "aiTrade", "hySpread"]).toContain(s.id);
    }
  });
});

describe("config", () => {
  it("validates against the schema", () => {
    for (const s of signals) SignalConfig.parse(s);
    for (const z of zones) ZoneConfig.parse(z);
  });

  it("lists every signal once, in the fixture's order", () => {
    expect(board.signals.map((s) => s.id)).toEqual(signals.map((s) => s.id));
  });

  it("scored weights sum to 10000 bp; context and event tiles weigh 0", () => {
    const scored = signals.filter((s) => s.scoring.kind !== "context" && s.scoring.kind !== "event");
    expect(scored.reduce((sum, s) => sum + s.weightBp, 0)).toBe(10000);
    for (const s of signals.filter((s) => !scored.includes(s))) expect(s.weightBp).toBe(0);
  });

  it("zones cover 0–100 without gaps", () => {
    const sorted = [...zones].sort((a, b) => a.min - b.min);
    expect(sorted[0].min).toBe(0);
    expect(sorted.at(-1)!.max).toBe(100);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i].min).toBe(sorted[i - 1].max + 1);
  });

  it("parody posts never use @handles (principle 7)", () => {
    for (const s of signals) {
      expect(s.post.name).not.toMatch(/@/);
      expect(s.post.text).not.toMatch(/@\w/);
    }
  });
});

describe("human readings (PRD §5)", () => {
  const ok = { signal: "spy", score: 1, trend: "flat", note: "Higher low held", link: "https://example.com/chart", readAt: "2026-12-07T22:00:00Z" };

  it("accepts a valid reading and the empty human.json", () => {
    expect(HumanReading.safeParse(ok).success).toBe(true);
    expect(HumanReadings.safeParse(human).success).toBe(true);
  });

  it("rejects copied ICE figures in a hySpread note", () => {
    expect(HumanReading.safeParse({ ...ok, signal: "hySpread", note: "Spread at 3.1%" }).success).toBe(false);
    expect(HumanReading.safeParse({ ...ok, signal: "hySpread", note: "Tight and calm" }).success).toBe(true);
  });

  it("rejects non-https links, long notes and out-of-range scores", () => {
    expect(HumanReading.safeParse({ ...ok, link: "http://example.com" }).success).toBe(false);
    expect(HumanReading.safeParse({ ...ok, note: "x".repeat(121) }).success).toBe(false);
    expect(HumanReading.safeParse({ ...ok, score: 3 }).success).toBe(false);
  });
});
