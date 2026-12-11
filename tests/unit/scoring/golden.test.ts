/**
 * The Dec 8 golden test (constitution principle 4, permanent): the engine rebuilds data/latest.json
 * from the fixture inputs, byte for byte.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import events from "@/config/events.2026-2027.json";
import holidays from "@/config/holidays.json";
import { engineTuning, scoring } from "@/config/scoring";
import { site } from "@/config/site";
import { HUMAN_READING_TTL_DAYS, signals } from "@/config/signals.config";
import { withV1Scoring } from "@/config/scoring.v1";
import { zones } from "@/config/zones";
import readings from "@/data/fixtures/dec8/readings.json";
import human from "@/data/fixtures/dec8/human.json";
import historyFixture from "@/data/fixtures/dec8/history.json";
import overrides from "@/data/fixtures/dec8/overrides.json";
import { buildBoard, type EngineConfig } from "@/lib/board";
import { BoardInput, EventsConfig, History, HolidaysConfig, OverridesConfig } from "@/lib/schema";

const cfg: EngineConfig = {
  signals,
  zones,
  holidays: HolidaysConfig.parse(holidays),
  events: EventsConfig.parse(events),
  overrides: OverridesConfig.parse(overrides),
  scoring,
  humanTtlDays: HUMAN_READING_TTL_DAYS,
  notReadYet: site.evidence.notReadYet,
  tuning: engineTuning,
  mode: "fixture",
};
const build = () => buildBoard(BoardInput.parse({ ...readings, human }), History.parse(historyFixture), cfg);
const text = (b: unknown) => JSON.stringify(b, null, 2) + "\n";

describe("Dec 8 golden board", () => {
  it("reproduces data/latest.json byte for byte", () => {
    expect(text(build())).toBe(readFileSync("data/latest.json", "utf8"));
  });

  it("under the frozen v1 weights and bands: index 45, Leaning bull-moderate, counts 2/3/2/3/0", () => {
    const b = buildBoard(BoardInput.parse({ ...readings, human }), History.parse(historyFixture), {
      ...cfg,
      signals: withV1Scoring(signals),
    });
    expect(b.index).toBe(45);
    expect(b.zone).toBe("tabs-open");
    expect(b.verdict.label).toBe("Leaning bull-moderate, not confirmed");
    expect(b.verdict.counts).toEqual({ bullish: 2, improving: 3, pending: 2, bearish: 3, neutral: 0 });
  });

  it("under the live v2 config: index 46, 47 Tabs Open, Leaning bull-moderate, counts 2/3/2/2 (+1 neutral: the context-only 10-yr)", () => {
    const b = build();
    expect(b.index).toBe(46);
    expect(b.zone).toBe("tabs-open");
    expect(b.verdict.label).toBe("Leaning bull-moderate, not confirmed");
    // v1 had the 10-yr as a bearish scored row (counts 2/3/2/3). As context it is neutral.
    expect(b.verdict.counts).toEqual({ bullish: 2, improving: 3, pending: 2, bearish: 2, neutral: 1 });
    expect(b.verdict.reason).toBe("Confirms at 3–4 bullish; Dec 9 and 10 can flip two.");
  });

  it("two builds are byte-identical (SC-005)", () => {
    expect(text(build())).toBe(text(build()));
  });

  it("builds well inside the SC-004 budget, even on a loaded CI machine", () => {
    build(); // warm up
    const start = performance.now();
    build();
    expect(performance.now() - start).toBeLessThan(2000);
  });
});
