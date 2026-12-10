/**
 * npm run data -- --fixture [--fixture-dir <dir>] [--out <dir>]
 *   Fixture mode (001): read stored inputs, build the board, write <out>/latest.json.
 *   Contract: specs/001-scoring-engine/contracts/data-cli.md
 * npm run data -- --live --data-dir <dir> [--now <iso>] [--manual] [--fail-source <id>]
 * npm run data -- --check-fresh --data-dir <dir> [--now <iso>]
 *   Live mode and the freshness guard (004). Contract: specs/004-data-pipeline/contracts/data-cli-live.md
 */
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ZodError } from "zod";
import events from "@/config/events.2026-2027.json";
import holidays from "@/config/holidays.json";
import staticReleases from "@/config/releases.2027.json";
import overridesConfig from "@/config/overrides.json";
import { pipeline as pipelineConfig } from "@/config/pipeline";
import { engineTuning, scoring } from "@/config/scoring";
import { site } from "@/config/site";
import { HUMAN_READING_TTL_DAYS, signals } from "@/config/signals.config";
import { zones } from "@/config/zones";
import { buildBoard, calendarProblems, type EngineConfig } from "@/lib/board";
import { toHistoryEntry } from "@/lib/history";
import { checkSignalsConfig } from "@/lib/score";
import {
  BoardInput,
  EventsConfig,
  History,
  HolidaysConfig,
  HumanReadings,
  Latest,
  OverridesConfig,
  ScoringConfig,
  type SignalId,
} from "@/lib/schema";
import { fetchAll, redact, scrub } from "@/scripts/fetch";
import { computeReadings, nextReleaseText } from "@/scripts/readings/compute";
import { checkFresh } from "@/scripts/readings/freshness";
import { mergeHuman, toHumanReading } from "@/scripts/readings/human-input";
import { PipelineConfig, checkPipelineConfig } from "@/scripts/readings/pipeline-config";
import { parseStaticReleases, releasesOrCache, staticScheduleWarnings } from "@/scripts/readings/releases";
import { buildRunRecord, exitCodeOf, toStepSummary, type RunRecord, type SourceStatus } from "@/scripts/readings/run-record";
import { readDataDir, upsertHistory, writeDataDir } from "@/scripts/readings/store";
import { nextSlot, shouldRun } from "@/scripts/schedule";

const DEFAULT_FIXTURE_DIR = "data/fixtures/dec8";
const DEFAULT_OUT_DIR = "data";

function readJson(dir: string, file: string): unknown {
  return JSON.parse(readFileSync(join(dir, file), "utf8"));
}

/** Builds the board from `fixtureDir` and writes `<outDir>/latest.json`. Throws, writing nothing, on any invalid input. */
export async function runFixture(opts: { fixtureDir: string; outDir: string }): Promise<Latest> {
  const problems = checkSignalsConfig(signals);
  if (problems.length > 0) throw new Error(`config/signals.config.ts is invalid:\n- ${problems.join("\n- ")}`);

  const readings = readJson(opts.fixtureDir, "readings.json") as object;
  const input = BoardInput.parse({ ...readings, human: HumanReadings.parse(readJson(opts.fixtureDir, "human.json")) });
  const history = History.parse(readJson(opts.fixtureDir, "history.json"));
  const cfg: EngineConfig = {
    signals,
    zones,
    holidays: HolidaysConfig.parse(holidays),
    events: EventsConfig.parse(events),
    // Fixture runs take overrides from the fixture dir so a live override never breaks the golden test.
    overrides: OverridesConfig.parse(readJson(opts.fixtureDir, "overrides.json")),
    scoring: ScoringConfig.parse(scoring),
    humanTtlDays: HUMAN_READING_TTL_DAYS,
    notReadYet: site.evidence.notReadYet,
    tuning: engineTuning,
    mode: "fixture", // a frozen day: live mode (004) is the one that rejects expired calendars
  };

  const board = Latest.parse(buildBoard(input, history, cfg));
  mkdirSync(opts.outDir, { recursive: true });
  writeFileSync(join(opts.outDir, "latest.json"), JSON.stringify(board, null, 2) + "\n");
  return board;
}

const VALUE_FLAGS = ["--fixture-dir", "--out"];
const KNOWN_FLAGS = ["--fixture", ...VALUE_FLAGS];

/** The first argument that is not a known fixture-mode flag or the value of one, or undefined. */
export function unknownArgument(args: readonly string[]): string | undefined {
  for (let i = 0; i < args.length; i++) {
    if (VALUE_FLAGS.includes(args[i])) i += 1; // its value; a missing value is reported by `flag`
    else if (!KNOWN_FLAGS.includes(args[i])) return args[i];
  }
  return undefined;
}

const LIVE_VALUE_FLAGS = ["--data-dir", "--now", "--fail-source"];
const LIVE_FLAGS = ["--live", "--check-fresh", "--manual", ...LIVE_VALUE_FLAGS];

/** The first argument that is not a known live-mode or `--check-fresh` flag or the value of one, or undefined. */
export function unknownLiveArgument(args: readonly string[]): string | undefined {
  for (let i = 0; i < args.length; i++) {
    if (LIVE_VALUE_FLAGS.includes(args[i])) i += 1;
    else if (!LIVE_FLAGS.includes(args[i])) return args[i];
  }
  return undefined;
}

function flag(args: string[], name: string, fallback: string): string {
  const at = args.indexOf(name);
  if (at < 0) return fallback;
  const value = args[at + 1];
  if (value === undefined || value.startsWith("--")) throw new Error(`${name} needs a value`);
  return value;
}

// ---------------------------------------------------------------------------------------------
// Live mode (spec 004). Contract: specs/004-data-pipeline/contracts/data-cli-live.md
// ---------------------------------------------------------------------------------------------

export type LiveOptions = {
  dataDir: string;
  /** The run clock, an ISO instant without milliseconds. A scheduled run uses its slot instead. */
  now: string;
  manual: boolean;
  /** Series (or `release:cpi` / `release:jobs`) to treat as failed without fetching (the SC-002 drill). */
  failSources: readonly string[];
  /** Only `FRED_API_KEY` and the `HUMAN_*` values are read. */
  env: Readonly<Record<string, string | undefined>>;
  fetchImpl: typeof fetch;
  /** Test seams. */
  sleep?: (ms: number) => Promise<void>;
  clock?: () => string;
  config?: { holidays?: unknown; events?: unknown; pipeline?: unknown; overrides?: unknown; staticReleases?: unknown };
};

const wallClock = () => new Date().toISOString().replace(/\.\d+Z$/, "Z");

function describeError(error: unknown): string {
  if (error instanceof ZodError) return error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`).join("; ");
  return error instanceof Error ? error.message : String(error);
}

/**
 * One live run. Never calls `process.exit` and never throws: a fatal problem comes back as outcome "fatal"
 * with the reason, and nothing is written. Files are written only after every output has been validated.
 */
export async function runLive(opts: LiveOptions): Promise<RunRecord> {
  const clock = opts.clock ?? wallClock;
  const startedAt = clock();
  const mode = opts.manual ? "manual" : "scheduled";
  const common = { startedAt, mode } as const;
  // Per-source results, kept outside the try so a fatal record still reports what was fetched.
  let known: SourceStatus[] = [];
  const record = (r: {
    outcome: RunRecord["outcome"];
    slot?: string | null;
    sources?: SourceStatus[];
    fallback?: SignalId[];
    board?: Latest | null;
    human?: RunRecord["human"];
    error?: string;
    reason?: string;
    staticReleases?: RunRecord["staticReleases"];
  }) =>
    buildRunRecord({
      ...common,
      endedAt: clock(),
      slot: r.slot ?? null,
      outcome: r.outcome,
      sources: r.sources ?? [],
      fallback: r.fallback ?? [],
      board: r.board ?? null,
      human: r.human ?? null,
      ...(r.error === undefined ? {} : { error: r.error }),
      ...(r.reason === undefined ? {} : { reason: r.reason }),
      ...(r.staticReleases === undefined ? {} : { staticReleases: r.staticReleases }),
    });

  try {
    // 1. Config and secret.
    const holidaysCfg = HolidaysConfig.parse(opts.config?.holidays ?? holidays);
    const eventsCfg = EventsConfig.parse(opts.config?.events ?? events);
    const pipe = PipelineConfig.parse(opts.config?.pipeline ?? pipelineConfig);
    const problems = [...checkSignalsConfig(signals), ...checkPipelineConfig(pipe, signals)];
    if (problems.length > 0) throw new Error(`config is invalid:\n- ${problems.join("\n- ")}`);
    const cfg: EngineConfig = {
      signals,
      zones,
      holidays: holidaysCfg,
      events: eventsCfg,
      overrides: OverridesConfig.parse(opts.config?.overrides ?? overridesConfig),
      scoring: ScoringConfig.parse(scoring),
      humanTtlDays: HUMAN_READING_TTL_DAYS,
      notReadYet: site.evidence.notReadYet,
      tuning: engineTuning,
      mode: "live",
    };
    const apiKey = opts.env.FRED_API_KEY ?? "";
    if (apiKey === "") throw new Error("FRED_API_KEY is not set");
    const closed = holidaysCfg.closed;

    // 2. The data dir, and the gate for a scheduled run.
    const data = readDataDir(opts.dataDir);
    let at = opts.now;
    let slot: string | null = null;
    if (!opts.manual) {
      const gate = shouldRun(opts.now, data.latest?.asOf ?? null, pipe.schedule, closed);
      if (!gate.run) return record({ outcome: "skipped", reason: gate.reason });
      at = slot = gate.slot;
    }
    const calendar = calendarProblems(cfg, at);
    if (calendar.length > 0) throw new Error(calendar.join("\n"));

    // 3. Human input (manual runs only).
    const human = opts.manual ? toHumanReading(opts.env, at) : null;

    // 4. Fetch, compute, score.
    const raw = await fetchAll({ apiKey, fetchImpl: opts.fetchImpl, failSources: opts.failSources, now: at, sleep: opts.sleep, cfg: pipe.fred });
    known = Object.values(raw).map((r) => (r.status === "failed" ? { id: r.id, status: "failed", error: r.error } : { id: r.id, status: "ok" }));
    const staticDates = parseStaticReleases(opts.config?.staticReleases ?? staticReleases);
    const rel = releasesOrCache({ cpi: raw["release:cpi"], jobs: raw["release:jobs"] }, data.releases, eventsCfg.releaseTimeET, at, pipe.fred.releases, staticDates);
    const staticReport = { used: rel.staticUsed, warnings: staticScheduleWarnings(staticDates, at, pipe.fred.releases.staticWarnDays) };
    const computed = computeReadings(
      raw,
      data.readings,
      { closed, lookbackTradingDays: scoring.lookbackTradingDays, sparkLength: scoring.sparkLength, readings: pipe.readings },
      nextReleaseText(rel.releases, at),
    );
    const mergedHuman = mergeHuman(data.human, human);
    const input = BoardInput.parse({
      now: at,
      nextRefresh: nextSlot(at, pipe.schedule, closed),
      readings: computed.readings,
      human: mergedHuman,
      releases: rel.releases,
    });
    // History is keyed by the exact asOf. A scheduled run's asOf is its slot, so that is one entry per slot;
    // a manual run between slots adds its own entry and never overwrites the previous slot's.
    // The entry with this very asOf is replaced below, so the board is built without it: a re-run gives the same bytes.
    const prior = data.history.filter((e) => e.asOf !== at);
    const board = Latest.parse(buildBoard(input, prior, cfg));
    const history = upsertHistory(data.history, toHistoryEntry(board), (asOf) => asOf);

    // 5. Write (all validated first), then report.
    writeDataDir(opts.dataDir, { latest: board, history, human: mergedHuman, readings: computed.cache, releases: rel.releases });
    const computeErrors = new Map(computed.failed.map((f) => [f.id, f.error]));
    const sources: SourceStatus[] = known.map((s) => {
      const error = s.error ?? computeErrors.get(s.id);
      return error === undefined ? s : { id: s.id, status: "failed", error };
    });
    const partial = sources.some((s) => s.status === "failed");
    return record({ outcome: partial ? "partial" : "ok", slot, sources, fallback: computed.fallback, board, human: human?.signal ?? null, staticReleases: staticReport });
  } catch (error) {
    return record({ outcome: "fatal", sources: known, error: scrub(describeError(error), opts.env.FRED_API_KEY ?? "") });
  }
}

function printRecord(r: RunRecord): void {
  console.log(JSON.stringify(r, null, 2));
  if (r.error) console.error(r.error);
  for (const w of r.staticReleases?.warnings ?? []) console.error(`warning: ${w}`);
  const summary = process.env.GITHUB_STEP_SUMMARY;
  if (summary) appendFileSync(summary, toStepSummary(r));
}

async function mainLive(args: string[]): Promise<number> {
  const unknown = unknownLiveArgument(args);
  const usage = "usage: --live --data-dir <dir> [--now <iso>] [--manual] [--fail-source <id>] | --check-fresh --data-dir <dir> [--now <iso>]";
  if (unknown !== undefined) {
    console.error(`unknown argument "${unknown}"; ${usage}`);
    return 2;
  }
  if (args.includes("--live") === args.includes("--check-fresh") || (args.includes("--manual") && !args.includes("--live"))) {
    console.error(usage);
    return 2;
  }
  try {
    const dataDir = flag(args, "--data-dir", "");
    if (dataDir === "") throw new Error("--data-dir is required");
    const wall = wallClock().slice(0, 16) + ":00Z"; // truncated to the minute
    const now = flag(args, "--now", wall);
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(now)) throw new Error("--now must look like 2026-12-09T14:37:00Z");
    if (Date.parse(now) > Date.parse(wallClock())) throw new Error("--now must not be in the future");

    if (args.includes("--check-fresh")) {
      const { ok, ageTradingDays } = checkFresh({ dataDir, now });
      const limit = pipelineConfig.freshness.maxTradingDays;
      if (!ok) {
        console.error(`latest.json is ${ageTradingDays} trading days old (limit ${limit}); refusing to ship it as live`);
        return 1;
      }
      console.log(`latest.json is ${ageTradingDays} trading days old (limit ${limit})`);
      return 0;
    }

    const failSources = args.flatMap((a, i) => (a === "--fail-source" ? [args[i + 1] ?? ""] : [])).filter((id) => id !== "");
    const result = await runLive({
      dataDir,
      now,
      manual: args.includes("--manual"),
      failSources,
      env: process.env,
      fetchImpl: fetch,
    });
    printRecord(result);
    return exitCodeOf(result.outcome);
  } catch (error) {
    console.error(redact(error instanceof Error ? error.message : String(error)));
    return 1;
  }
}

async function main(args: string[]): Promise<number> {
  if (args.includes("--live") || args.includes("--check-fresh")) return mainLive(args);
  const unknown = unknownArgument(args);
  if (unknown !== undefined) {
    console.error(`unknown argument "${unknown}"; usage: --fixture [--fixture-dir <dir>] [--out <dir>] | --live ... | --check-fresh ...`);
    return 2;
  }
  if (!args.includes("--fixture")) {
    console.error("usage: --fixture [--fixture-dir <dir>] [--out <dir>] | --live --data-dir <dir> | --check-fresh --data-dir <dir>");
    return 2;
  }
  try {
    const board = await runFixture({
      fixtureDir: flag(args, "--fixture-dir", DEFAULT_FIXTURE_DIR),
      outDir: flag(args, "--out", DEFAULT_OUT_DIR),
    });
    console.log(`latest.json: index ${board.index}, ${board.zone}, "${board.verdict.label}"`);
    return 0;
  } catch (error) {
    // Invalid input reads fine as a message; anything else is a bug worth a stack.
    if (error instanceof ZodError) console.error(error.message);
    else console.error(error instanceof Error ? (error.stack ?? error.message) : error);
    return 1;
  }
}

if (process.argv[1]?.endsWith("build-data.ts")) {
  main(process.argv.slice(2)).then((code) => process.exit(code));
}
