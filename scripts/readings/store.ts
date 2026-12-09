/**
 * The data directory (spec 004 data-model.md): read with bootstrap, validate, then write stable bytes.
 * Files: latest.json, history.json, human.json (hub contracts) and readings.json, releases.json (s4 caches).
 * Nothing is written until every output has parsed; each write is a temp file and then a rename.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { BoardInput, History, HumanReadings, Latest, Reading, SignalId } from "@/lib/schema";

/** The last good engine reading per FRED signal (R6). */
export const ReadingsCache = z.partialRecord(SignalId, Reading);
export type ReadingsCache = z.infer<typeof ReadingsCache>;

/** The last successful release-date lists (D3). */
export const ReleasesCache = BoardInput.shape.releases;
export type ReleasesCache = z.infer<typeof ReleasesCache>;

export type DataDir = {
  latest: Latest | null;
  history: History;
  human: HumanReadings;
  readings: ReadingsCache;
  releases: ReleasesCache;
};
export type DataOut = Omit<DataDir, "latest"> & { latest: Latest };

const NO_HUMAN = { spy: null, aiTrade: null, hySpread: null };
const FILES = ["latest", "history", "human", "readings", "releases"] as const;

function readOne<T>(dir: string, name: string, schema: z.ZodType<T>, fallback: T): T {
  const path = join(dir, `${name}.json`);
  if (!existsSync(path)) return fallback;
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(`${name}.json is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new Error(`${name}.json is invalid: ${parsed.error.message}`);
  return parsed.data;
}

/** Reads the data directory; a missing file is bootstrapped, an invalid one throws (never overwritten). */
export function readDataDir(dir: string): DataDir {
  return {
    latest: readOne(dir, "latest", Latest.nullable(), null),
    history: readOne(dir, "history", History, []),
    human: readOne(dir, "human", HumanReadings, NO_HUMAN),
    readings: readOne(dir, "readings", ReadingsCache, {}),
    releases: readOne(dir, "releases", ReleasesCache, { cpi: [], jobs: [] }),
  };
}

const text = (value: unknown) => JSON.stringify(value, null, 2) + "\n";

/** `JSON.stringify(value, null, 2)` plus a newline, via a temp file and a rename. */
export function writeJsonStable(path: string, value: unknown): void {
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, text(value));
  renameSync(tmp, path);
}

/** Validates all five outputs, then writes them. Nothing is written if any is invalid. */
export function writeDataDir(dir: string, data: DataOut): void {
  const out: Record<(typeof FILES)[number], unknown> = {
    latest: Latest.parse(data.latest),
    history: History.parse(data.history),
    human: HumanReadings.parse(data.human),
    readings: ReadingsCache.parse(data.readings),
    releases: ReleasesCache.parse(data.releases),
  };
  mkdirSync(dir, { recursive: true });
  const temps: Array<[string, string]> = [];
  try {
    for (const name of FILES) {
      const tmp = join(dir, `${name}.json.tmp`);
      writeFileSync(tmp, text(out[name]));
      temps.push([tmp, join(dir, `${name}.json`)]);
    }
  } catch (error) {
    for (const [tmp] of temps) rmSync(tmp, { force: true });
    throw error;
  }
  for (const [tmp, final] of temps) renameSync(tmp, final);
}

/**
 * Replaces the entry whose key equals the new entry's key, otherwise appends. Sorted by `asOf`.
 * Live mode keys by the exact `asOf` (one entry per scheduled slot, plus one per manual run).
 */
export function upsertHistory(history: History, entry: History[number], keyOf: (asOf: string) => string): History {
  const key = keyOf(entry.asOf);
  const kept = history.filter((e) => keyOf(e.asOf) !== key);
  return [...kept, entry].sort((a, b) => a.asOf.localeCompare(b.asOf));
}
