/**
 * All FRED-derived readings with a per-signal fallback (spec 004 US2, research R6). Pure.
 * A signal whose source failed, or whose raw series cannot become a reading, takes its last good reading
 * from the cache (original `asOf` kept), or null when there is none (the board shows "not read yet").
 */
import { scoring } from "@/config/scoring";
import { formatEventDate } from "@/lib/calendar";
import type { Reading, SignalId } from "@/lib/schema";
import type { RawSeries } from "@/scripts/fetch";
import { cpiReading } from "@/scripts/readings/cpi";
import { dailyReading } from "@/scripts/readings/daily";
import { fedPathReading } from "@/scripts/readings/fed-path";
import { fill, type ReadingCtx } from "@/scripts/readings/format";
import { jobsReading } from "@/scripts/readings/jobs";
import type { ReadingsCache, ReleasesCache } from "@/scripts/readings/store";

/** Which FRED series feed each signal (PRD §5). The ids' lookbacks and ranges live in config/pipeline.ts. */
export const SIGNAL_SERIES = {
  fedPath: ["DGS2", "DFEDTARU"],
  cpi: ["CPIAUCSL"],
  yield10: ["DGS10"],
  breakeven10: ["T10YIE"],
  realYield: ["DFII10"],
  brent: ["DCOILBRENTEU"],
  jobs: ["PAYEMS"],
} as const;
export type FredSignal = keyof typeof SIGNAL_SERIES;

export type ComputeResult = {
  /** One entry per FRED signal: the fresh reading, the cached one, or null. */
  readings: Partial<Record<FredSignal, Reading | null>>;
  /** The readings cache to write back: fresh readings, with old entries kept for signals that failed. */
  cache: ReadingsCache;
  /** Sources that failed, redacted: a fetch failure or a series that could not become a reading. */
  failed: Array<{ id: string; error: string }>;
  /** Signals that fell back to the cache (or to null). */
  fallback: FredSignal[];
};

/** "Dec 10, 8:30am" for the first release at or after `now`, else the configured TBA copy. */
export function nextReleaseText(releases: ReleasesCache, now: string): { cpi: string; jobs: string } {
  const text = (list: readonly string[]): string => {
    const next = list.find((at) => Date.parse(at) >= Date.parse(now));
    return next ? formatEventDate(next, true) : scoring.noNextEvent;
  };
  return { cpi: text(releases.cpi), jobs: text(releases.jobs) };
}

function build(signal: FredSignal, obs: (id: string) => RawSeries["observations"], ctx: ReadingCtx): Reading {
  switch (signal) {
    case "fedPath":
      return fedPathReading(obs("DGS2"), obs("DFEDTARU"), ctx);
    case "cpi":
      return cpiReading(obs("CPIAUCSL"), ctx);
    case "jobs":
      return jobsReading(obs("PAYEMS"), ctx);
    case "yield10":
      return dailyReading(signal, obs("DGS10"), ctx);
    case "breakeven10":
      return dailyReading(signal, obs("T10YIE"), ctx);
    case "realYield":
      return dailyReading(signal, obs("DFII10"), ctx);
    case "brent":
      return dailyReading(signal, obs("DCOILBRENTEU"), ctx);
  }
}

/**
 * A cached CPI or jobs reading keeps its value and `asOf`, but its "Next print" note is rebuilt from the
 * current release list: the cached date may already be in the past. The cache itself keeps the old entry.
 */
function refreshNote(signal: FredSignal, cached: Reading | null, ctx: ReadingCtx): Reading | null {
  if (cached === null || (signal !== "cpi" && signal !== "jobs")) return cached;
  return { ...cached, note: fill(ctx.readings[signal].note, { nextRelease: ctx.nextRelease }) };
}

export function computeReadings(
  raw: Readonly<Record<string, RawSeries>>,
  cache: ReadingsCache,
  base: Omit<ReadingCtx, "nextRelease">,
  nextRelease: { cpi: string; jobs: string },
): ComputeResult {
  const readings: ComputeResult["readings"] = {};
  const nextCache: ReadingsCache = { ...cache };
  const failed: ComputeResult["failed"] = [];
  const fallback: FredSignal[] = [];

  for (const signal of Object.keys(SIGNAL_SERIES) as FredSignal[]) {
    const ids = SIGNAL_SERIES[signal] as readonly string[];
    const bad = ids.filter((id) => raw[id]?.status !== "ok");
    for (const id of bad) failed.push({ id, error: raw[id]?.error ?? `${id}: not fetched` });
    let reading: Reading | null = null;
    const ctx: ReadingCtx = { ...base, nextRelease: signal === "jobs" ? nextRelease.jobs : nextRelease.cpi };
    if (bad.length === 0) {
      try {
        reading = build(signal, (id) => raw[id].observations, ctx);
      } catch (error) {
        failed.push({ id: ids[0], error: `${ids[0]}: ${error instanceof Error ? error.message : String(error)}` });
      }
    }
    if (reading) {
      readings[signal] = reading;
      nextCache[signal] = reading;
    } else {
      readings[signal] = refreshNote(signal, cache[signal] ?? null, ctx);
      fallback.push(signal);
    }
  }
  return { readings, cache: nextCache, failed, fallback };
}

export type { SignalId };
