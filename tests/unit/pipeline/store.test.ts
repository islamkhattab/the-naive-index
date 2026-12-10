import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import holidays from "@/config/holidays.json";
import { pipeline } from "@/config/pipeline";
import { History, Latest } from "@/lib/schema";
import { slotOf } from "@/scripts/schedule";
import {
  ReadingsCache,
  readDataDir,
  upsertHistory,
  writeDataDir,
  writeJsonStable,
} from "@/scripts/readings/store";

type HistoryEntry = History[number];
const tmp = () => mkdtempSync(join(tmpdir(), "tni-store-"));
const of = (asOf: string) => slotOf(asOf, pipeline.schedule, holidays.closed) as string;

const entry = (asOf: string, index = 40): HistoryEntry => ({
  asOf,
  index,
  zone: "limit-order",
  counts: { bullish: 2, improving: 3, pending: 2, bearish: 3, neutral: 0 },
  signals: [{ id: "yield10", score: -1, status: "bearish" }],
});

describe("readDataDir", () => {
  it("bootstraps every missing file", () => {
    const dir = tmp();
    const d = readDataDir(dir);
    expect(d.latest).toBeNull();
    expect(d.history).toEqual([]);
    expect(d.human).toEqual({ spy: null, aiTrade: null, hySpread: null });
    expect(d.readings).toEqual({});
    expect(d.releases).toEqual({ cpi: [], jobs: [] });
  });

  it("reads and validates the files that exist", () => {
    const dir = tmp();
    writeFileSync(join(dir, "latest.json"), readFileSync("data/latest.json"));
    expect(readDataDir(dir).latest?.index).toBe(45);
  });

  it("throws on an invalid file instead of overwriting it", () => {
    const dir = tmp();
    writeFileSync(join(dir, "history.json"), '{"not":"an array"}');
    expect(() => readDataDir(dir)).toThrow(/history\.json/);
  });

  it("names the file when it is not JSON at all", () => {
    const dir = tmp();
    writeFileSync(join(dir, "readings.json"), "{ truncated");
    expect(() => readDataDir(dir)).toThrow(/readings\.json is not valid JSON/);
  });
});

describe("writeJsonStable / writeDataDir", () => {
  it("writes byte-identical output twice, 2-space indent and a trailing newline", () => {
    const dir = tmp();
    const value = { b: 1, a: [1, 2] };
    writeJsonStable(join(dir, "x.json"), value);
    const first = readFileSync(join(dir, "x.json"), "utf8");
    writeJsonStable(join(dir, "x.json"), value);
    expect(readFileSync(join(dir, "x.json"), "utf8")).toBe(first);
    expect(first).toBe(JSON.stringify(value, null, 2) + "\n");
  });

  it("leaves no temp file behind", () => {
    const dir = tmp();
    writeJsonStable(join(dir, "x.json"), { a: 1 });
    expect(readdirSync(dir)).toEqual(["x.json"]);
  });

  it("writes the 5 files, creating the directory", () => {
    const dir = join(tmp(), "nested", "data");
    const latest = Latest.parse(JSON.parse(readFileSync("data/latest.json", "utf8")));
    writeDataDir(dir, {
      latest,
      history: [],
      human: { spy: null, aiTrade: null, hySpread: null },
      readings: {},
      releases: { cpi: [], jobs: [] },
    });
    expect(readdirSync(dir).sort()).toEqual(["history.json", "human.json", "latest.json", "readings.json", "releases.json"]);
  });

  it("writes nothing when any output is invalid", () => {
    const dir = join(tmp(), "data");
    mkdirSync(dir);
    const bad = { latest: { nope: 1 }, history: [], human: { spy: null, aiTrade: null, hySpread: null }, readings: {}, releases: { cpi: [], jobs: [] } };
    expect(() => writeDataDir(dir, bad as never)).toThrow();
    expect(readdirSync(dir)).toEqual([]);
    expect(existsSync(join(dir, "latest.json"))).toBe(false);
    expect(statSync(dir).isDirectory()).toBe(true);
  });
});

describe("upsertHistory", () => {
  it("appends a new slot", () => {
    const h = upsertHistory([entry("2026-12-09T14:30:00Z")], entry("2026-12-09T16:30:00Z"), of);
    expect(h.map((e) => e.asOf)).toEqual(["2026-12-09T14:30:00Z", "2026-12-09T16:30:00Z"]);
  });

  it("replaces the entry of the same slot", () => {
    const h = upsertHistory([entry("2026-12-09T14:30:00Z", 40)], entry("2026-12-09T14:50:00Z", 55), of);
    expect(h).toHaveLength(1);
    expect(h[0].index).toBe(55);
  });

  it("keeps the output sorted by asOf", () => {
    const h = upsertHistory([entry("2026-12-09T16:30:00Z"), entry("2026-12-09T14:30:00Z")], entry("2026-12-09T18:30:00Z"), of);
    expect(h.map((e) => e.asOf)).toEqual(["2026-12-09T14:30:00Z", "2026-12-09T16:30:00Z", "2026-12-09T18:30:00Z"]);
  });

  it("is idempotent for the same entry", () => {
    const once = upsertHistory([], entry("2026-12-09T14:30:00Z"), of);
    expect(upsertHistory(once, entry("2026-12-09T14:30:00Z"), of)).toEqual(once);
  });

  it("produces a valid, compact history: no value, spark or hySpread value (FR-005)", () => {
    const h = upsertHistory([], entry("2026-12-09T14:30:00Z"), of);
    expect(() => History.parse(h)).not.toThrow();
    const text = JSON.stringify(h);
    expect(text).not.toMatch(/"value"|"spark"|"display"|"note"/);
  });

  it("stays under 1 MB for 220 entries", () => {
    const signals = Array.from({ length: 12 }, () => ({ id: "yield10" as const, score: 1, status: "bullish" as const }));
    const h = Array.from({ length: 220 }, (_, i) => ({
      ...entry(`2026-${String(1 + Math.floor(i / 28)).padStart(2, "0")}-${String(1 + (i % 28)).padStart(2, "0")}T14:30:00Z`, i % 100),
      signals,
    }));
    expect(Buffer.byteLength(JSON.stringify(h, null, 2))).toBeLessThan(1_000_000);
  });
});

describe("ReadingsCache", () => {
  it("accepts a partial record of readings", () => {
    expect(() =>
      ReadingsCache.parse({ yield10: { value: 5, value20d: 4.6, display: "5.00%", note: "n", asOf: "2026-12-08", spark: [4.6, 5] } }),
    ).not.toThrow();
    expect(() => ReadingsCache.parse({ yield10: { value: "5" } })).toThrow();
  });
});
