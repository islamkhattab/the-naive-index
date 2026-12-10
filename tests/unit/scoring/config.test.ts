import { describe, expect, it } from "vitest";
import { signals } from "@/config/signals.config";
import type { SignalConfig } from "@/lib/schema";
import { checkSignalsConfig, scoreSignal } from "@/lib/score";

const copy = (): SignalConfig[] => structuredClone(signals) as SignalConfig[];
const find = (list: SignalConfig[], id: string) => list.find((s) => s.id === id) as SignalConfig;
const has = (problems: string[], text: RegExp) => problems.some((p) => text.test(p));

describe("checkSignalsConfig (FR-008)", () => {
  it("returns no problems for the real config", () => {
    expect(checkSignalsConfig(signals)).toEqual([]);
  });

  it("reports weights that do not sum to 10000 bp", () => {
    const c = copy();
    find(c, "fedPath").weightBp = 1400;
    expect(has(checkSignalsConfig(c), /weights.*10000/i)).toBe(true);
  });

  it("checks the weight total at its edges (TA6)", () => {
    const withTotal = (total: number): SignalConfig[] => {
      const c = copy();
      find(c, "fedPath").weightBp += total - 10000;
      return c;
    };
    expect(has(checkSignalsConfig(withTotal(10000)), /weights/i)).toBe(false);
    expect(checkSignalsConfig(withTotal(9999))).toEqual(["weights sum to 9999 bp, expected 10000"]);
    expect(has(checkSignalsConfig(withTotal(10001)), /sum to 10001/)).toBe(true);
    expect(has(checkSignalsConfig(withTotal(9000)), /sum to 9000/)).toBe(true);
    expect(has(checkSignalsConfig(withTotal(0)), /sum to 0/)).toBe(true);
  });

  it("reports a band gap", () => {
    const c = copy();
    const y = find(c, "yield10").scoring as Extract<SignalConfig["scoring"], { kind: "bands" }>;
    y.bands[1].max = 4.4; // the 4.4–4.5 stretch is now uncovered
    expect(has(checkSignalsConfig(c), /yield10.*gap/i)).toBe(true);
  });

  it("reports a band that is covered twice", () => {
    const c = copy();
    const y = find(c, "yield10").scoring as Extract<SignalConfig["scoring"], { kind: "bands" }>;
    y.bands[1].max = 4.6; // overlaps the 4.5–5.0 band
    expect(has(checkSignalsConfig(c), /yield10.*overlap/i)).toBe(true);
  });

  it("reports an edge both bands include or both exclude", () => {
    const c = copy();
    const y = find(c, "yield10").scoring as Extract<SignalConfig["scoring"], { kind: "bands" }>;
    y.bands[0].maxInclusive = true; // 4.0 now belongs to two bands
    expect(has(checkSignalsConfig(c), /yield10.*overlap/i)).toBe(true);
  });

  it("reports bands that do not reach infinity", () => {
    const c = copy();
    const y = find(c, "yield10").scoring as Extract<SignalConfig["scoring"], { kind: "bands" }>;
    y.bands[4].max = 9;
    expect(has(checkSignalsConfig(c), /yield10/i)).toBe(true);
  });

  it("reports a rules list without the catch-all", () => {
    const c = copy();
    const cpi = find(c, "cpi").scoring as Extract<SignalConfig["scoring"], { kind: "rules" }>;
    cpi.rules.pop();
    expect(has(checkSignalsConfig(c), /cpi.*catch-all/i)).toBe(true);
  });

  it("reports a non-zero weight on context and event signals", () => {
    const c = copy();
    find(c, "jobs").weightBp = 100;
    find(c, "fomc").weightBp = 100;
    const problems = checkSignalsConfig(c);
    expect(has(problems, /jobs.*weight/i)).toBe(true);
    expect(has(problems, /fomc.*weight/i)).toBe(true);
  });

  it("reports an empty copy field", () => {
    for (const field of ["label", "bullIf", "bearIf", "why", "watchFor"] as const) {
      const c = copy();
      find(c, "brent")[field] = "  ";
      expect(has(checkSignalsConfig(c), new RegExp(`brent.*${field}`)), field).toBe(true);
    }
    const c = copy();
    find(c, "brent").post.text = "";
    expect(has(checkSignalsConfig(c), /brent.*post\.text/)).toBe(true);
  });
});

describe("watchFor copy stays evergreen (UAT 2026-12-10)", () => {
  it("never names a calendar date, so it cannot go stale", () => {
    const dated = /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d{1,2}\b/;
    expect(signals.filter((s) => dated.test(s.watchFor)).map((s) => s.id)).toEqual([]);
  });
});

describe("sample tuning (SC-003): config alone moves a score", () => {
  it("moving the yield10 5.0 edge to 5.1 scores 5.05 as 0 instead of −1", () => {
    const original = find(copy(), "yield10");
    expect(scoreSignal(original, { value: 5.05 })).toBe(-1);

    const tuned = find(copy(), "yield10");
    const bands = (tuned.scoring as Extract<SignalConfig["scoring"], { kind: "bands" }>).bands;
    bands[2].max = 5.1;
    bands[3].min = 5.1;
    expect(scoreSignal(tuned, { value: 5.05 })).toBe(0);
    expect(checkSignalsConfig(copy().map((s) => (s.id === "yield10" ? tuned : s)))).toEqual([]);
  });
});
