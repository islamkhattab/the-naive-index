import { describe, expect, it } from "vitest";
import { NO_FEATURED_MESSAGE, pickFeaturedSignal } from "@/lib/featured";
import type { Latest } from "@/lib/schema";
import { allUnread, configs, dec8, noFlip, tieBoard } from "./fixtures";

function clone(b: Latest): Latest {
  return JSON.parse(JSON.stringify(b)) as Latest;
}

describe("pickFeaturedSignal", () => {
  it("no scored flip in the fixture (v2: the 10-yr is context), so Dec 8 falls back to the largest |score|: cpi", () => {
    expect(pickFeaturedSignal(dec8, configs)?.signal.id).toBe("cpi");
  });
  it("returns a scored lastFlip signal first", () => {
    const b = clone(dec8);
    b.lastFlip = { signalId: "brent", from: "improving", to: "bearish", at: "2026-12-08" };
    expect(pickFeaturedSignal(b, configs)?.signal.id).toBe("brent");
  });
  it("falls back to the largest |score| when there is no flip", () => {
    const s = pickFeaturedSignal(noFlip, configs);
    expect(s).not.toBeNull();
    const max = Math.max(...noFlip.signals.filter((x) => x.score !== null).map((x) => Math.abs(x.score!)));
    expect(Math.abs(s!.signal.score)).toBe(max);
  });
  it("breaks |score| ties by weightBp", () => {
    expect(pickFeaturedSignal(tieBoard, configs)?.signal.id).toBe("cpi");
  });
  it("breaks full ties by config order", () => {
    const b = clone(tieBoard);
    b.signals.find((s) => s.id === "cpi")!.score = 0;
    b.signals.find((s) => s.id === "yield10")!.score = 0;
    b.signals.find((s) => s.id === "fedPath")!.score = 2; // 1500
    b.signals.find((s) => s.id === "spy")!.score = -2; // 1500, later in config
    expect(pickFeaturedSignal(b, configs)?.signal.id).toBe("fedPath");
  });
  it("skips a lastFlip signal that was never read", () => {
    const b = clone(dec8);
    b.signals.find((s) => s.id === "yield10")!.score = null;
    const s = pickFeaturedSignal(b, configs);
    expect(s).not.toBeNull();
    expect(s?.signal.id).not.toBe("yield10");
  });
  it("never returns event tiles or unread signals", () => {
    for (const b of [dec8, noFlip, tieBoard]) {
      const s = pickFeaturedSignal(b, configs)!;
      expect(s.signal.kind).not.toBe("event");
      expect(s.signal.score).not.toBeNull();
      expect(s.config.id).toBe(s.signal.id);
    }
  });
  it("returns null when every scored signal is unread", () => {
    expect(pickFeaturedSignal(allUnread, configs)).toBeNull();
  });
  it("exposes one message for the nothing-to-feature case", () => {
    expect(NO_FEATURED_MESSAGE).toBe("No featured signal: every scored signal is unread");
  });
  it("does not mutate the board", () => {
    const before = JSON.stringify(dec8);
    pickFeaturedSignal(dec8, configs);
    expect(JSON.stringify(dec8)).toBe(before);
  });
});
