/**
 * npm run data -- --fixture [--fixture-dir <dir>] [--out <dir>]
 * Fixture mode of the data script (001): read stored inputs, build the board, write <out>/latest.json.
 * Live mode (network fetch, history append) arrives with 004. Contract: specs/001-scoring-engine/contracts/data-cli.md
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import events from "@/config/events.2026-2027.json";
import holidays from "@/config/holidays.json";
import { scoring } from "@/config/scoring";
import { HUMAN_READING_TTL_DAYS, signals } from "@/config/signals.config";
import { zones } from "@/config/zones";
import { buildBoard, type EngineConfig } from "@/lib/board";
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
} from "@/lib/schema";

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
  };

  const board = Latest.parse(buildBoard(input, history, cfg));
  mkdirSync(opts.outDir, { recursive: true });
  writeFileSync(join(opts.outDir, "latest.json"), JSON.stringify(board, null, 2) + "\n");
  return board;
}

function flag(args: string[], name: string, fallback: string): string {
  const at = args.indexOf(name);
  if (at < 0) return fallback;
  const value = args[at + 1];
  if (value === undefined || value.startsWith("--")) throw new Error(`${name} needs a value`);
  return value;
}

async function main(args: string[]): Promise<number> {
  if (!args.includes("--fixture")) {
    console.error("live mode arrives with 004; run with --fixture");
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
    console.error(error instanceof Error ? error.message : error);
    return 1;
  }
}

if (process.argv[1]?.endsWith("build-data.ts")) {
  main(process.argv.slice(2)).then((code) => process.exit(code));
}
