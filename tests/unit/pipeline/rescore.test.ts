/** One-off rescore of past live boards after the v3 rule change (2026-12-31). */
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import events from "@/config/events.2026-2027.json";
import holidays from "@/config/holidays.json";
import { engineTuning, scoring } from "@/config/scoring";
import { site } from "@/config/site";
import { HUMAN_READING_TTL_DAYS, signals } from "@/config/signals.config";
import { zones } from "@/config/zones";
import readings from "@/data/fixtures/dec8/readings.json";
import human from "@/data/fixtures/dec8/human.json";
import { buildBoard, type EngineConfig } from "@/lib/board";
import { toHistoryEntry } from "@/lib/history";
import {
  BoardInput,
  EventsConfig,
  History,
  HolidaysConfig,
  OverridesConfig,
  type SignalConfig,
} from "@/lib/schema";
import { rescoreHistory, type Snapshot } from "@/scripts/readings/rescore";
import { runRescore } from "@/scripts/rescore-history";

/** cpi and breakeven10 as they were before v3. */
const OLD: Record<string, SignalConfig["scoring"]> = {
  cpi: {
    kind: "rules",
    inputs: ["yoy", "yoyPrev", "yoyPrev2"],
    rules: [
      { score: 2, all: [{ input: "yoy", op: "<", value: 2.5 }, { input: "yoy", op: "falling", prints: 2 }] },
      { score: 1, all: [{ input: "yoy", op: "<", value: 3.0 }, { input: "yoy", op: "falling", prints: 2 }] },
      { score: -2, all: [{ input: "yoy", op: ">", value: 5.0 }, { input: "yoy", op: "rising", prints: 1 }] },
      { score: -1, all: [{ input: "yoy", op: ">", value: 4.0 }, { input: "yoy", op: "rising", prints: 1 }] },
      { score: 0, all: [] },
    ],
  },
  breakeven10: {
    kind: "bands",
    input: "value",
    bands: [
      { score: -2, max: 1.75, maxInclusive: false },
      { score: -1, min: 1.75, minInclusive: true, max: 2.0, maxInclusive: false },
      { score: 1, min: 2.0, minInclusive: true, max: 2.15, maxInclusive: false },
      { score: 2, min: 2.15, minInclusive: true, max: 2.25, maxInclusive: true },
      { score: 1, min: 2.25, minInclusive: false, max: 2.3, maxInclusive: true },
      { score: 0, min: 2.3, minInclusive: false, max: 2.6, maxInclusive: true },
      { score: -1, min: 2.6, minInclusive: false, max: 2.8, maxInclusive: true },
      { score: -2, min: 2.8, minInclusive: false },
    ],
  },
};
const oldSignals = (signals as SignalConfig[]).map((s) => (OLD[s.id] ? { ...s, scoring: OLD[s.id] } : s));

const config = (list: readonly SignalConfig[]): EngineConfig => ({
  signals: list,
  zones,
  holidays: HolidaysConfig.parse(holidays),
  events: EventsConfig.parse(events),
  overrides: OverridesConfig.parse({ signals: {}, verdict: null }),
  scoring,
  humanTtlDays: HUMAN_READING_TTL_DAYS,
  notReadYet: site.evidence.notReadYet,
  tuning: engineTuning,
  mode: "live",
});

/** The inputs of one run: the live CPI and breakeven values of late December. */
function inputAt(now: string) {
  const input = BoardInput.parse(structuredClone({ ...readings, human }));
  input.now = now;
  input.nextRefresh = now;
  const r = input.readings;
  Object.assign(r.cpi!, {
    value: 3.7,
    value20d: 3.7,
    inputs: { yoy: 3.7, yoyPrev: 3.7, yoyPrev2: 3.4 },
    inputs20d: { yoy: 3.7, yoyPrev: 3.4, yoyPrev2: 3.3 },
  });
  Object.assign(r.breakeven10!, { value: 2.16, value20d: 2.18 });
  return input;
}

/** A board as the old rules saved it: its history entry and the data-commit snapshot behind it. */
function saved(now: string) {
  const input = inputAt(now);
  const latest = buildBoard(input, [], config(oldSignals));
  const snapshot: Snapshot = { latest, readings: structuredClone(input.readings) as Snapshot["readings"] };
  return { entry: toHistoryEntry(latest), snapshot };
}

const BEFORE = saved("2026-12-11T19:00:00Z"); // before scoringSince
const A = saved("2026-12-29T20:30:00Z");
const B = saved("2026-12-30T20:30:00Z");
const history = History.parse([BEFORE.entry, A.entry, B.entry]);
const snapshots = new Map([A, B].map((x) => [x.entry.asOf, x.snapshot]));
const opts = { signals, zones, since: engineTuning.scoringSince };
const run = (h: History = history, find = (asOf: string) => snapshots.get(asOf) ?? null) => rescoreHistory(h, find, opts);
const row = (h: History[number], id: string) => h.signals.find((s) => s.id === id)!;

describe("rescoreHistory", () => {
  const out = run();

  it("recomputes cpi and breakeven10 scores, statuses, counts, index and zone", () => {
    const [, a] = out.history;
    expect(row(A.entry, "cpi")).toMatchObject({ score: 0, status: "neutral" });
    expect(row(a, "cpi")).toMatchObject({ score: -1, status: "bearish" });
    expect(row(A.entry, "breakeven10")).toMatchObject({ score: 2, status: "bullish" });
    expect(row(a, "breakeven10")).toMatchObject({ score: 1, status: "bullish" });
    expect(a.counts).toEqual({ ...A.entry.counts, neutral: A.entry.counts.neutral - 1, bearish: A.entry.counts.bearish + 1 });
    // The same inputs through the engine give the same entry.
    expect(a).toEqual(toHistoryEntry(buildBoard(inputAt(A.entry.asOf), [], config(signals))));
    expect(out.changes.map((c) => [c.asOf, c.before, c.after])).toEqual([
      [A.entry.asOf, A.entry.index, a.index],
      [B.entry.asOf, B.entry.index, out.history[2].index],
    ]);
    expect(a.index).toBeLessThan(A.entry.index);
    expect(() => History.parse(out.history)).not.toThrow();
  });

  it("keeps every other signal as recorded, even where live config would score it differently", () => {
    const [, a] = out.history;
    const others = (h: History[number]) => h.signals.filter((s) => s.id !== "cpi" && s.id !== "breakeven10");
    expect(others(a)).toEqual(others(A.entry));
  });

  it("leaves entries before scoringSince byte-identical", () => {
    expect(JSON.stringify(out.history[0])).toBe(JSON.stringify(BEFORE.entry));
  });

  it("is idempotent", () => {
    const again = run(out.history);
    expect(JSON.stringify(again.history)).toBe(JSON.stringify(out.history));
    expect(again.changes.every((c) => c.before === c.after)).toBe(true);
  });

  it("keeps a pending status pending", () => {
    const entry = structuredClone(A.entry);
    row(entry, "cpi").status = "pending";
    const snapshot = structuredClone(A.snapshot);
    snapshot.latest.signals.find((s) => s.id === "cpi")!.status = "pending";
    const [a] = run([entry], () => snapshot).history;
    expect(row(a, "cpi")).toMatchObject({ score: -1, status: "pending" });
  });

  const broken = (edit: (s: Snapshot) => void) => {
    const s = structuredClone(A.snapshot);
    edit(s);
    return () => run([A.entry], () => s);
  };

  it("fails when no data commit has the entry's asOf", () => {
    expect(() => run(history, () => null)).toThrow(/2026-12-29T20:30:00Z.*no data commit/);
  });

  it("fails on missing or mismatched raw inputs instead of guessing", () => {
    expect(broken((s) => delete s.readings.cpi)).toThrow(/cpi.*no recorded reading/);
    expect(broken((s) => delete s.readings.cpi!.inputs)).toThrow(/cpi.*inputs/);
    expect(broken((s) => delete s.readings.cpi!.inputs!.yoyPrev2)).toThrow(/yoyPrev2/);
    expect(broken((s) => (s.readings.breakeven10!.value = 2.5))).toThrow(/breakeven10.*does not match/);
    expect(broken((s) => (s.readings.cpi!.asOf = "2026-10-02"))).toThrow(/cpi.*does not match/);
    expect(
      broken((s) => (s.latest.signals.find((x) => x.id === "cpi")!.override = { setAt: "2026-12-01", expiresAt: "2027-01-01T00:00:00Z" })),
    ).toThrow(/cpi.*override/);
  });

  it("fails when the snapshot is not the board the entry came from", () => {
    expect(broken((s) => (s.latest.signals.find((x) => x.id === "brent")!.status = "pending"))).toThrow(/brent/);
  });

  it("fails when the recorded index does not follow from the recorded scores under today's weights", () => {
    expect(() => run([{ ...A.entry, index: A.entry.index + 1 }])).toThrow(/index/);
  });
});

describe("the first v3 board after a rescore", () => {
  const next = (h: History) => buildBoard(inputAt("2026-12-31T20:30:00Z"), h, config(signals));

  it("shows rule-made movement against the un-rescored history", () => {
    const board = next(history);
    expect(board.lastFlip).toEqual({ signalId: "cpi", from: "neutral", to: "bearish", at: "2026-12-31" });
    expect(board.delta1d).toBeLessThan(0);
  });

  it("shows none against the rescored history", () => {
    const board = next(run().history);
    expect(board.lastFlip?.signalId).not.toBe("cpi");
    expect(board.lastFlip?.signalId).not.toBe("breakeven10");
    expect(board.delta1d).toBe(0);
  });
});

describe("runRescore (git and files)", () => {
  const text = (v: unknown) => JSON.stringify(v, null, 2) + "\n";
  /** A data branch with one commit per run, each holding that run's board, readings and history so far. */
  function repo() {
    const dir = mkdtempSync(join(tmpdir(), "rescore-"));
    const git = (...args: string[]) => execFileSync("git", args, { cwd: dir, encoding: "utf8" });
    const commit = (files: Record<string, unknown>) => {
      for (const [name, v] of Object.entries(files)) writeFileSync(join(dir, `${name}.json`), text(v));
      git("add", "-A");
      git("-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-q", "-m", "data");
      return git("rev-parse", "HEAD").trim();
    };
    git("init", "-q", "-b", "data");
    const first = commit({ ...A.snapshot, history: [BEFORE.entry, A.entry] });
    const tip = commit({ ...B.snapshot, history });
    const outPath = join(mkdtempSync(join(tmpdir(), "rescore-out-")), "history.json");
    return { dir, git, commit, first, tip, outPath };
  }

  it("rescores the history.json of the ref, writes only the output file and makes no commit", () => {
    const { dir, git, tip, outPath } = repo();
    // A stale or edited copy in the working tree must not be what gets rescored.
    writeFileSync(join(dir, "history.json"), text([BEFORE.entry, A.entry]));
    const result = runRescore({ outPath, ref: "data", repoDir: dir });
    expect(result.commit).toBe(tip);
    expect(result.changes).toHaveLength(2);
    expect(readFileSync(outPath, "utf8")).toBe(text(run().history));
    expect(git("rev-parse", "HEAD").trim()).toBe(tip);
    expect(git("status", "--porcelain")).toBe(" M history.json\n");
  });

  it("reads history and inputs from a pinned commit", () => {
    const { dir, first, outPath } = repo();
    const result = runRescore({ outPath, ref: first, repoDir: dir });
    expect(result.commit).toBe(first);
    expect(result.changes.map((c) => c.asOf)).toEqual([A.entry.asOf]);
  });

  it("fails when history.json at the ref does not end at that ref's latest.json", () => {
    const { dir, commit, outPath } = repo();
    commit({ history: [BEFORE.entry, A.entry] }); // the newest board is missing
    expect(() => runRescore({ outPath, ref: "data", repoDir: dir })).toThrow(/newest entry.*latest\.json/);
    expect(existsSync(outPath)).toBe(false);
  });

  it("writes nothing when an input cannot be found", () => {
    const { dir, commit, outPath } = repo();
    commit({ history: [{ ...A.entry, asOf: "2026-12-28T20:30:00Z" }, A.entry, B.entry] });
    expect(() => runRescore({ outPath, ref: "data", repoDir: dir })).toThrow(/no data commit/);
    expect(existsSync(outPath)).toBe(false);
  });

  const cli = (...args: string[]) => spawnSync("npx", ["tsx", "scripts/rescore-history.ts", ...args], { encoding: "utf8" });

  it.each([
    ["no --out", []],
    ["--in, which no longer exists", ["--in", "x.json", "--out", "y.json"]],
  ])("exits 2 on %s", (_name, args) => {
    const r = cli(...args);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/usage: --out/);
  });
});
