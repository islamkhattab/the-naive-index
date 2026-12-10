import { readFileSync, mkdtempSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { pipeline } from "@/config/pipeline";
import { site } from "@/config/site";
import { Latest } from "@/lib/schema";
import { runLive, type LiveOptions } from "@/scripts/build-data";
import { exitCodeOf } from "@/scripts/readings/run-record";
import { fixtureFetch } from "./helpers";

const KEY = "TEST_KEY_do_not_use_0123456789";
const NOW = "2026-12-09T14:37:00Z";
const tmp = () => mkdtempSync(join(tmpdir(), "tni-fail-"));
const read = (dir: string, f: string) => readFileSync(join(dir, f), "utf8");
const board = (dir: string) => Latest.parse(JSON.parse(read(dir, "latest.json")));
const opts = (dataDir: string, extra: Partial<LiveOptions> = {}): LiveOptions => ({
  dataDir,
  now: NOW,
  manual: false,
  failSources: [],
  env: { FRED_API_KEY: KEY },
  fetchImpl: fixtureFetch(),
  sleep: async () => {},
  ...extra,
});
const tile = (dir: string, id: string) => board(dir).signals.find((s) => s.id === id)!;

/**
 * A data dir whose cached yield10 reading is old (asOf 2026-12-04, value 4.9), and whose every other cached
 * reading has a distinct value (1.23), so a tile showing the fixture value proves it was refreshed.
 */
async function seeded(): Promise<string> {
  const dir = tmp();
  await runLive(opts(dir, { now: "2026-12-09T14:37:00Z" }));
  const cache = JSON.parse(read(dir, "readings.json"));
  for (const id of Object.keys(cache)) cache[id] = { ...cache[id], value: 1.23, display: "stale-cache" };
  cache.yield10 = { ...cache.yield10, value: 4.9, asOf: "2026-12-04", display: "4.90%" };
  writeFileSync(join(dir, "readings.json"), JSON.stringify(cache, null, 2) + "\n");
  return dir;
}
const LATER = "2026-12-09T16:41:00Z"; // the next slot

describe("a source fails (US2-AS1, SC-002)", () => {
  it("a 500 keeps the cached yield10 with its original asOf, updates the rest, writes the files, ends partial", async () => {
    const dir = await seeded();
    const r = await runLive(
      opts(dir, { now: LATER, fetchImpl: fixtureFetch({ DGS10: () => new Response("", { status: 500 }) }) }),
    );
    expect(r.outcome).toBe("partial");
    expect(exitCodeOf(r.outcome)).toBe(3);
    expect(r.sources.find((s) => s.id === "DGS10")).toMatchObject({ status: "failed" });
    expect(r.fallback).toEqual(["yield10"]);
    expect(board(dir).asOf).toBe("2026-12-09T16:30:00Z"); // the board still moved on
    expect(tile(dir, "yield10")).toMatchObject({ value: 4.9, asOf: "2026-12-04", display: "4.90%" });
    for (const [id, value] of [["breakeven10", 2.3], ["realYield", 2.7], ["brent", 88.5], ["fedPath", 2.4], ["cpi", 3.2], ["jobs", 60]] as const) {
      expect(tile(dir, id).value, id).toBe(value); // refreshed, not the 1.23 cache
    }
    expect(JSON.parse(read(dir, "readings.json")).yield10.asOf).toBe("2026-12-04"); // the cache keeps the old entry
  });

  it("exactly that tile goes stale, three trading days after its observation", async () => {
    const dir = await seeded();
    const ok = tmp();
    await runLive(opts(ok, { now: LATER }));
    const failed = await runLive(opts(dir, { now: LATER, failSources: ["DGS10"] }));
    const okRecord = await runLive(opts(tmp(), { now: LATER }));
    expect(okRecord.staleSignals).not.toContain("yield10");
    expect(failed.staleSignals.filter((id) => !okRecord.staleSignals.includes(id))).toEqual(["yield10"]);
    expect(tile(dir, "yield10").stale).toBe(true);
  });

  it("a timeout is treated the same way", async () => {
    const dir = await seeded();
    const hang: typeof fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (new URL(String(input)).searchParams.get("series_id") !== "DGS10") return fixtureFetch()(input, init);
      return new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(init.signal?.reason)));
    }) as typeof fetch;
    const fastFail = { ...pipeline, fred: { ...pipeline.fred, timeoutMs: 20, retries: 0 } };
    const r = await runLive(opts(dir, { now: LATER, fetchImpl: hang, config: { pipeline: fastFail } }));
    expect(r.outcome).toBe("partial");
    expect(r.sources.find((s) => s.id === "DGS10")?.error).toMatch(/timed out/);
    expect(tile(dir, "yield10").asOf).toBe("2026-12-04");
    expect(tile(dir, "breakeven10").value).toBe(2.3);
  });

  it("with no cache the signal is null: 'not read yet', left out of the index, partial", async () => {
    const dir = tmp();
    const r = await runLive(opts(dir, { failSources: ["DGS10"] }));
    expect(r.outcome).toBe("partial");
    const t = tile(dir, "yield10");
    expect(t).toMatchObject({ value: null, score: null, asOf: null, stale: true, display: site.evidence.notReadYet });
    const counted = board(dir).verdict.counts;
    const sum = counted.bullish + counted.improving + counted.pending + counted.bearish + counted.neutral;
    const full = tmp();
    await runLive(opts(full));
    const all = board(full).verdict.counts;
    expect(sum).toBe(all.bullish + all.improving + all.pending + all.bearish + all.neutral - 1);
  });

  it("fed path fails when only DFEDTARU fails", async () => {
    const dir = tmp();
    const r = await runLive(opts(dir, { failSources: ["DFEDTARU"] }));
    expect(r.outcome).toBe("partial");
    expect(r.fallback).toEqual(["fedPath"]);
    expect(tile(dir, "fedPath").value).toBeNull();
  });
});

describe("a source returns nonsense (US2-AS2)", () => {
  it("an out-of-range or malformed body is a failure, and the bad value appears nowhere", async () => {
    const dir = await seeded();
    const bad = JSON.stringify({ observations: [{ date: "2026-12-08", value: "503.0" }] });
    const r = await runLive(
      opts(dir, { now: LATER, fetchImpl: fixtureFetch({ DGS10: () => new Response(bad, { status: 200 }) }) }),
    );
    expect(r.outcome).toBe("partial");
    expect(r.sources.find((s) => s.id === "DGS10")?.status).toBe("failed");
    expect(tile(dir, "yield10").asOf).toBe("2026-12-04");
    const everything = JSON.stringify(r) + readdirSync(dir).map((f) => read(dir, f)).join("\n");
    expect(everything).not.toContain("503");

    const dir2 = await seeded();
    const r2 = await runLive(opts(dir2, { now: LATER, fetchImpl: fixtureFetch({ DGS10: () => new Response("<html>", { status: 200 }) }) }));
    expect(r2.outcome).toBe("partial");
  });
});

describe("an invalid board writes nothing (US2-AS3)", () => {
  it("a reading dated after the board date is fatal and leaves every file untouched", async () => {
    const dir = await seeded();
    const files = readdirSync(dir);
    const before = Object.fromEntries(files.map((f) => [f, { bytes: read(dir, f), mtime: statSync(join(dir, f)).mtimeMs }]));
    // The recorded series end on 2026-12-08; a manual run dated 12-07 would show tomorrow's data.
    const r = await runLive(opts(dir, { manual: true, now: "2026-12-07T15:00:00Z" }));
    expect(r.outcome).toBe("fatal");
    expect(exitCodeOf(r.outcome)).toBe(1);
    expect(r.error).toMatch(/after the board date/);
    // The per-source results were already known, and the fatal record keeps them.
    expect(r.sources).toHaveLength(10);
    expect(r.sources.every((s) => s.status === "ok")).toBe(true);
    expect(readdirSync(dir)).toEqual(files);
    for (const f of files) {
      expect(read(dir, f)).toBe(before[f].bytes);
      expect(statSync(join(dir, f)).mtimeMs).toBe(before[f].mtime);
    }
  });
});

describe("release dates fail (US4-AS2)", () => {
  it("uses the cached list and ends partial", async () => {
    const dir = await seeded();
    const before = JSON.parse(read(dir, "releases.json"));
    const r = await runLive(
      opts(dir, { now: LATER, fetchImpl: fixtureFetch({ "release:cpi": () => new Response("", { status: 503 }) }) }),
    );
    expect(r.outcome).toBe("partial");
    expect(r.sources.find((s) => s.id === "release:cpi")?.status).toBe("failed");
    // The cached list is kept as is; the static schedule only adds dates after its latest one.
    const after: string[] = JSON.parse(read(dir, "releases.json")).cpi;
    expect(after.slice(0, before.cpi.length)).toEqual(before.cpi);
    expect(after.slice(before.cpi.length).every((at) => at > before.cpi.at(-1))).toBe(true);
    expect(board(dir).events.find((e) => e.id === "cpi")?.at).toBe("2026-12-10T13:30:00Z");
    expect(tile(dir, "yield10").value).toBe(5); // the market tiles refreshed
    expect(tile(dir, "breakeven10").value).toBe(2.3);
  });
});
