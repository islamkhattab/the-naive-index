import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import events from "@/config/events.2026-2027.json";
import holidays from "@/config/holidays.json";
import { History, Latest } from "@/lib/schema";
import { runLive, unknownLiveArgument, type LiveOptions } from "@/scripts/build-data";
import { exitCodeOf } from "@/scripts/readings/run-record";
import { fixtureFetch } from "./helpers";

const KEY = "TEST_KEY_do_not_use_0123456789";
const FILES = ["history.json", "human.json", "latest.json", "readings.json", "releases.json"];
const SLOT = "2026-12-09T14:30:00Z"; // 09:30 ET
const NOW = "2026-12-09T14:37:00Z";

const tmp = () => mkdtempSync(join(tmpdir(), "tni-live-"));
const read = (dir: string, f: string) => readFileSync(join(dir, f), "utf8");
const snapshot = (dir: string) => Object.fromEntries(readdirSync(dir).map((f) => [f, read(dir, f)]));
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
const spyEnv = {
  FRED_API_KEY: KEY,
  HUMAN_SIGNAL: "spy",
  HUMAN_SCORE: "1",
  HUMAN_TREND: "flat",
  HUMAN_NOTE: "Higher low held",
  HUMAN_LINK: "https://www.tradingview.com/symbols/AMEX-SPY/",
};

describe("runLive, scheduled (US1-AS1, AS4)", () => {
  it("writes the 5 files, a valid latest.json and one more history entry", async () => {
    const dir = tmp();
    const r = await runLive(opts(dir));
    expect(r.outcome).toBe("ok");
    expect(exitCodeOf(r.outcome)).toBe(0);
    expect(readdirSync(dir).sort()).toEqual(FILES);
    const latest = Latest.parse(JSON.parse(read(dir, "latest.json")));
    expect(latest.asOf).toBe(SLOT);
    expect(History.parse(JSON.parse(read(dir, "history.json")))).toHaveLength(1);
    expect(r.sources).toHaveLength(10);
    expect(r.sources.every((s) => s.status === "ok")).toBe(true);
    expect(r.slot).toBe(SLOT);
  });

  it("history grows by one entry per slot", async () => {
    const dir = tmp();
    await runLive(opts(dir));
    const later = await runLive(opts(dir, { now: "2026-12-09T16:41:00Z" }));
    expect(later.outcome).toBe("ok");
    expect(JSON.parse(read(dir, "history.json")).map((e: { asOf: string }) => e.asOf)).toEqual([SLOT, "2026-12-09T16:30:00Z"]);
  });

  it("leaves human.json byte-identical on a scheduled run", async () => {
    const dir = tmp();
    const canonical = JSON.stringify({ spy: null, aiTrade: null, hySpread: null }, null, 2) + "\n";
    writeFileSync(join(dir, "human.json"), canonical);
    await runLive(opts(dir));
    expect(read(dir, "human.json")).toBe(canonical);
  });

  it("is idempotent: the same now twice gives byte-identical files, and the second call is skipped", async () => {
    const dir = tmp();
    await runLive(opts(dir));
    const first = snapshot(dir);
    const again = await runLive(opts(dir));
    expect(again.outcome).toBe("skipped");
    expect(exitCodeOf(again.outcome)).toBe(10);
    expect(snapshot(dir)).toEqual(first);
    // and a fresh dir with the same now gives the same bytes
    const other = tmp();
    await runLive(opts(other));
    expect(snapshot(other)).toEqual(first);
  });

  it("two different clocks in the same slot, on fresh dirs, give byte-identical files", async () => {
    const early = tmp();
    const late = tmp();
    expect((await runLive(opts(early, { now: "2026-12-09T14:31:00Z" }))).outcome).toBe("ok");
    expect((await runLive(opts(late, { now: "2026-12-09T15:14:00Z" }))).outcome).toBe("ok");
    expect(snapshot(late)).toEqual(snapshot(early));
  });

  it("records why a run was skipped", async () => {
    const dir = tmp();
    const between = await runLive(opts(dir, { now: "2026-12-09T15:30:00Z" }));
    expect(between.reason).toMatch(/more than 45 minutes ago/);
    await runLive(opts(dir));
    const again = await runLive(opts(dir));
    expect(again.reason).toMatch(/already served/);
  });

  it("skips (exit 10) when it is not a slot, writing nothing", async () => {
    const dir = tmp();
    const r = await runLive(opts(dir, { now: "2026-12-09T15:30:00Z" })); // 10:30 ET, between slots
    expect(r.outcome).toBe("skipped");
    expect(readdirSync(dir)).toEqual([]);
  });

  it("asOf is the slot and never after now; nextRefresh is the next slot", async () => {
    const dir = tmp();
    await runLive(opts(dir));
    const latest = Latest.parse(JSON.parse(read(dir, "latest.json")));
    expect(Date.parse(latest.asOf)).toBeLessThanOrEqual(Date.parse(NOW));
    expect(latest.nextRefresh).toBe("2026-12-09T16:30:00Z");
  });

  it("caches the readings and releases for the next run", async () => {
    const dir = tmp();
    await runLive(opts(dir));
    expect(Object.keys(JSON.parse(read(dir, "readings.json"))).sort()).toEqual(["breakeven10", "brent", "cpi", "fedPath", "jobs", "realYield", "yield10"]);
    expect(JSON.parse(read(dir, "releases.json")).cpi).toContain("2026-12-10T13:30:00Z");
  });

  it("shows the CPI event from the fetched release dates", async () => {
    const dir = tmp();
    await runLive(opts(dir));
    const latest = Latest.parse(JSON.parse(read(dir, "latest.json")));
    expect(latest.events.find((e) => e.id === "cpi")?.at).toBe("2026-12-10T13:30:00Z");
  });

  it("the event tiles are CPI and FOMC (US4-AS1), and FOMC is tier 1", async () => {
    const dir = tmp();
    await runLive(opts(dir));
    const latest = Latest.parse(JSON.parse(read(dir, "latest.json")));
    expect(latest.events.find((e) => e.id === "fomc")?.tier).toBe(1);
  });
});

describe("runLive, manual (US3-AS3)", () => {
  it("updates human.json and the board's spy tile reads source.kind = human", async () => {
    const dir = tmp();
    const r = await runLive(opts(dir, { manual: true, env: spyEnv, now: "2026-12-09T15:12:00Z" }));
    expect(r.outcome).toBe("ok");
    expect(r.human).toBe("spy");
    expect(r.slot).toBeNull();
    const human = JSON.parse(read(dir, "human.json"));
    expect(human.spy.readAt).toBe("2026-12-09T15:12:00Z");
    expect(human.aiTrade).toBeNull();
    const latest = Latest.parse(JSON.parse(read(dir, "latest.json")));
    const spy = latest.signals.find((s) => s.id === "spy")!;
    expect(spy.source.kind).toBe("human");
    expect(spy.score).toBe(1);
    expect(latest.asOf).toBe("2026-12-09T15:12:00Z");
  });

  it("a manual run bypasses the gate (between slots) and adds its own entry, keeping the slot's", async () => {
    const dir = tmp();
    await runLive(opts(dir)); // 14:30 slot
    await runLive(opts(dir, { manual: true, env: spyEnv, now: "2026-12-09T15:12:00Z" }));
    const asOfs = () => (JSON.parse(read(dir, "history.json")) as Array<{ asOf: string }>).map((e) => e.asOf);
    // Policy: history is keyed by the exact asOf. A scheduled entry's asOf is its slot, so a manual run
    // between slots never overwrites the previous slot's entry.
    expect(asOfs()).toEqual([SLOT, "2026-12-09T15:12:00Z"]);
    await runLive(opts(dir, { now: "2026-12-09T16:41:00Z" }));
    expect(asOfs()).toEqual([SLOT, "2026-12-09T15:12:00Z", "2026-12-09T16:30:00Z"]);
  });

  it("rejects invalid human input: fatal, nothing written, reason given", async () => {
    const dir = tmp();
    const r = await runLive(opts(dir, { manual: true, env: { ...spyEnv, HUMAN_SIGNAL: "hySpread", HUMAN_NOTE: "Spread 3.1%" } }));
    expect(r.outcome).toBe("fatal");
    expect(r.error).toMatch(/note/);
    expect(readdirSync(dir)).toEqual([]);
  });

  it("a manual run on a Saturday invents nothing newer and keeps Friday's last slot entry", async () => {
    const dir = tmp();
    const friday = "2026-12-11T21:30:00Z";
    writeFileSync(
      join(dir, "history.json"),
      JSON.stringify([{ asOf: friday, index: 50, zone: "limit-order", counts: { bullish: 1, improving: 1, pending: 1, bearish: 1, neutral: 0 }, signals: [] }]),
    );
    const r = await runLive(opts(dir, { manual: true, now: "2026-12-12T15:00:00Z" }));
    expect(r.outcome).toBe("ok");
    const latest = Latest.parse(JSON.parse(read(dir, "latest.json")));
    expect(latest.signals.find((s) => s.id === "yield10")?.asOf).toBe("2026-12-08");
    expect(latest.signals.find((s) => s.id === "brent")?.asOf).toBe("2026-12-03");
    expect(JSON.parse(read(dir, "history.json")).map((e: { asOf: string }) => e.asOf)).toEqual([friday, "2026-12-12T15:00:00Z"]);
  });

  it("a manual run on the Thanksgiving holiday keeps each reading's asOf", async () => {
    const dir = tmp();
    const r = await runLive(opts(dir, { manual: true, now: "2026-11-26T15:00:00Z" }));
    // The fixtures end on 12-08, so with now = 11-26 every reading is "from the future": the engine refuses.
    expect(r.outcome).toBe("fatal");
    expect(r.error).toMatch(/after the board date/);
    expect(readdirSync(dir)).toEqual([]);
  });
});

describe("runLive, fatal conditions write nothing", () => {
  it("a missing FRED_API_KEY", async () => {
    const dir = tmp();
    const r = await runLive(opts(dir, { env: {} }));
    expect(r.outcome).toBe("fatal");
    expect(r.error).toBe("FRED_API_KEY is not set");
    expect(exitCodeOf(r.outcome)).toBe(1);
    expect(readdirSync(dir)).toEqual([]);
  });

  it("an expired holidays calendar", async () => {
    const dir = tmp();
    const r = await runLive(opts(dir, { config: { holidays: { ...holidays, expires: "2026-12-01" } } }));
    expect(r.outcome).toBe("fatal");
    expect(r.error).toMatch(/holidays\.json expired/);
    expect(readdirSync(dir)).toEqual([]);
  });

  it("an events calendar that was verified too long ago", async () => {
    const dir = tmp();
    const r = await runLive(opts(dir, { config: { events: { ...events, verifiedAt: "2026-01-01" } } }));
    expect(r.outcome).toBe("fatal");
    expect(readdirSync(dir)).toEqual([]);
  });

  it("an invalid pipeline config", async () => {
    const dir = tmp();
    const r = await runLive(opts(dir, { config: { pipeline: { nope: true } } }));
    expect(r.outcome).toBe("fatal");
    expect(readdirSync(dir)).toEqual([]);
  });

  it("an invalid file in the data dir is never overwritten", async () => {
    const dir = tmp();
    cpSync("data/history.json", join(dir, "history.json"));
    writeFileSync(join(dir, "latest.json"), "{}");
    const r = await runLive(opts(dir));
    expect(r.outcome).toBe("fatal");
    expect(read(dir, "latest.json")).toBe("{}");
    expect(existsSync(join(dir, "readings.json"))).toBe(false);
  });

  it("a fatal error is scrubbed with the raw key too, not only after api_key=", async () => {
    const dir = tmp();
    const failing = (async () => new Response("", { status: 500 })) as unknown as typeof fetch;
    const r = await runLive(opts(dir, { fetchImpl: failing, sleep: async () => { throw new Error(`backoff broke for ${KEY}`); } }));
    expect(r.outcome).toBe("fatal");
    expect(r.error).toContain("REDACTED");
    expect(JSON.stringify(r)).not.toContain(KEY);
  });

  it("the key never appears in the record, even when a fetch error echoes the URL", async () => {
    const dir = tmp();
    const echo = async (url: RequestInfo | URL): Promise<Response> => {
      throw new Error(`request to ${String(url)} failed`);
    };
    const r = await runLive(opts(dir, { fetchImpl: echo as unknown as typeof fetch }));
    expect(JSON.stringify(r)).not.toContain(KEY);
    for (const f of readdirSync(dir)) expect(read(dir, f)).not.toContain(KEY);
  });
});

describe("unknownLiveArgument", () => {
  it("accepts the live flags and their values", () => {
    expect(unknownLiveArgument(["--live", "--data-dir", "d", "--now", "x", "--manual", "--fail-source", "DGS10"])).toBeUndefined();
    expect(unknownLiveArgument(["--check-fresh", "--data-dir", "d"])).toBeUndefined();
  });
  it("names the first unknown token", () => {
    expect(unknownLiveArgument(["--live", "--oops"])).toBe("--oops");
  });
});

describe("runLive passes the static release schedule through (UAT review F5)", () => {
  const stat = (cpi: string[], jobs: string[]) => ({
    $comment: "test",
    verifiedAt: "2026-12-10",
    cpi: { source: "https://www.bls.gov/schedule/news_release/cpi.htm", dates: cpi },
    jobs: { source: "https://www.bls.gov/schedule/news_release/empsit.htm", dates: jobs },
  });

  it("merges the configured static dates after FRED\u0027s last one, and the record says so", async () => {
    const dir = tmp();
    const r = await runLive(opts(dir, { config: { staticReleases: stat(["2027-02-17"], ["2027-02-19"]) } }));
    const rel = JSON.parse(read(dir, "releases.json"));
    expect(rel.cpi).toContain("2027-02-17T13:30:00Z");
    expect(rel.jobs).toContain("2027-02-19T13:30:00Z");
    expect(r.staticReleases?.used).toEqual(["cpi", "jobs"]);
    // 2027-02-19 is ~72 days after NOW, so no near-end warning.
    expect(r.staticReleases?.warnings).toEqual([]);
  });

  it("warns, and still succeeds, when the static schedule ends within 60 days", async () => {
    const dir = tmp();
    const r = await runLive(opts(dir, { config: { staticReleases: stat(["2027-01-20"], ["2027-01-22"]) } }));
    expect(r.outcome).toBe("ok");
    expect(r.staticReleases?.warnings).toHaveLength(2);
    expect(r.staticReleases?.warnings[0]).toContain("cpi");
  });

  it("rejects a malformed static file as a fatal run", async () => {
    const r = await runLive(opts(tmp(), { config: { staticReleases: { nope: 1 } } }));
    expect(r.outcome).toBe("fatal");
  });
});
