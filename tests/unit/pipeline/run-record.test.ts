import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Latest } from "@/lib/schema";
import { buildRunRecord, exitCodeOf, toStepSummary } from "@/scripts/readings/run-record";

const board = Latest.parse(JSON.parse(readFileSync("data/latest.json", "utf8")));
const sources = [
  { id: "DGS10", status: "failed" as const, error: "DGS10: HTTP 500 for https://x.test/a?api_key=SECRETKEY&b=1" },
  { id: "DGS2", status: "ok" as const },
  { id: "release:cpi", status: "ok" as const },
];
const base = {
  startedAt: "2026-12-09T14:37:00Z",
  endedAt: "2026-12-09T14:37:20Z",
  mode: "scheduled" as const,
  slot: "2026-12-09T14:30:00Z",
  outcome: "partial" as const,
  sources,
  fallback: ["yield10" as const],
  board,
  human: null,
};

describe("buildRunRecord", () => {
  it("has every field of data-model.md", () => {
    const r = buildRunRecord(base);
    expect(Object.keys(r)).toEqual(["startedAt", "endedAt", "mode", "slot", "outcome", "sources", "fallback", "staleSignals", "human"]);
    expect(r.fallback).toEqual(["yield10"]);
    expect(r.human).toBeNull();
  });

  it("lists the signals the board marks stale", () => {
    const r = buildRunRecord(base);
    expect(r.staleSignals).toEqual(board.signals.filter((s) => s.stale).map((s) => s.id));
  });

  it("redacts every error", () => {
    const r = buildRunRecord(base);
    expect(JSON.stringify(r)).not.toContain("SECRETKEY");
    expect(r.sources[0].error).toContain("api_key=REDACTED");
    expect(r.sources[1]).toEqual({ id: "DGS2", status: "ok" });
  });

  it("has no stale list when there is no board (a skipped or fatal run)", () => {
    const r = buildRunRecord({ ...base, board: null, outcome: "fatal", error: "boom api_key=SECRETKEY" });
    expect(r.staleSignals).toEqual([]);
    expect(r.error).toBe("boom api_key=REDACTED");
  });
});

describe("a skipped run", () => {
  it("records the gate's reason and shows it in the summary", () => {
    const r = buildRunRecord({ ...base, outcome: "skipped", slot: null, sources: [], fallback: [], board: null, reason: "slot 2026-12-09T14:30:00Z is already served" });
    expect(r.reason).toBe("slot 2026-12-09T14:30:00Z is already served");
    expect(toStepSummary(r)).toContain("- Skipped: slot 2026-12-09T14:30:00Z is already served");
  });
});

describe("toStepSummary", () => {
  it("has one table row per source and states the outcome", () => {
    const md = toStepSummary(buildRunRecord(base));
    const rows = md.split("\n").filter((l) => /^\| (DGS10|DGS2|release:cpi) /.test(l));
    expect(rows).toHaveLength(3);
    expect(md).toContain("partial");
    expect(md).not.toContain("SECRETKEY");
  });
});

describe("exitCodeOf", () => {
  it("maps outcomes to the contract's exit codes", () => {
    expect(exitCodeOf("ok")).toBe(0);
    expect(exitCodeOf("partial")).toBe(3);
    expect(exitCodeOf("skipped")).toBe(10);
    expect(exitCodeOf("fatal")).toBe(1);
  });
});

describe("static release schedule in the run record (UAT review F2)", () => {
  it("adds nothing when the run did not report it", () => {
    expect(buildRunRecord(base)).not.toHaveProperty("staticReleases");
  });
  it("lists the kinds that used static dates and the warnings, in the step summary", () => {
    const r = buildRunRecord({ ...base, staticReleases: { used: ["cpi"], warnings: ["static release schedule for cpi ends 2027-12-10"] } });
    expect(r.staticReleases).toEqual({ used: ["cpi"], warnings: ["static release schedule for cpi ends 2027-12-10"] });
    const md = toStepSummary(r);
    expect(md).toContain("- Static release dates used for: cpi");
    expect(md).toContain("- Warning: static release schedule for cpi ends 2027-12-10");
  });
  it("says none when no kind needed the static schedule", () => {
    const md = toStepSummary(buildRunRecord({ ...base, staticReleases: { used: [], warnings: [] } }));
    expect(md).toContain("- Static release dates used for: none");
    expect(md).not.toContain("Warning");
  });
});
