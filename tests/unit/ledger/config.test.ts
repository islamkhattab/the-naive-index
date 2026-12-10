import { describe, expect, it } from "vitest";
import { signals } from "@/config/signals.config";
import { site } from "@/config/site";
import { SignalConfig } from "@/lib/schema";

describe("ledger config contract", () => {
  it("every signal config parses", () => {
    expect(() => SignalConfig.array().parse(signals)).not.toThrow();
  });
  it("every non-event config has a 1-80 character summary without an @", () => {
    for (const c of signals.filter((s) => s.scoring.kind !== "event")) {
      expect(c.summary, c.id).toBeTruthy();
      expect(c.summary!.length, c.id).toBeGreaterThanOrEqual(1);
      expect(c.summary!.length, c.id).toBeLessThanOrEqual(80);
      expect(c.summary, c.id).not.toContain("@");
    }
  });
  it("has four math lines and the 4th takes {days}", () => {
    expect(site.ledger.mathLines).toHaveLength(4);
    expect(site.ledger.mathLines[3]).toContain("{days}");
  });
  it("has every site.ledger key the UI contract names, non-empty", () => {
    const l = site.ledger;
    for (const k of [
      "orderLabel", "byWeight", "byTrend", "pressedGlyph", "heading", "weight", "contextOnly", "stale",
      "totalLabel", "total", "neverReadNote", "mathHeading", "readFullMath",
    ] as const) {
      expect(l[k], k).toBeTruthy();
    }
    for (const v of Object.values(l.columns)) expect(v).toBeTruthy();
  });
});
