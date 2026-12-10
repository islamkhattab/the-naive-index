/**
 * Release dates to UTC instants, with a cache fallback (spec 004 US4, data-model.md "ReleasesCache").
 * FRED returns dates only; the 08:30 ET time comes from `config/events.*.json` and is converted with DST.
 */
import type { RawSeries } from "@/scripts/fetch";
import type { ReleasesCache } from "@/scripts/readings/store";
import { etToUtc } from "@/scripts/schedule";

const DAY_MS = 86_400_000;

export type ReleaseWindow = { keepPastDays: number; keepFutureDays: number };

/** `YYYY-MM-DD` release dates to ascending instants, kept only within [now - keepPastDays, now + keepFutureDays]. */
export function toReleaseInstants(dates: readonly string[], timeET: string, now: string, window: ReleaseWindow): string[] {
  const from = Date.parse(now) - window.keepPastDays * DAY_MS;
  const to = Date.parse(now) + window.keepFutureDays * DAY_MS;
  return [...new Set(dates.map((d) => etToUtc(d, timeET)))]
    .filter((at) => Date.parse(at) >= from && Date.parse(at) <= to)
    .sort();
}

/** Fresh lists where the fetch worked; the cached list (and the source id in `failed`) where it did not. */
export function releasesOrCache(
  raw: { cpi: RawSeries; jobs: RawSeries },
  cache: ReleasesCache,
  releaseTimeET: { cpi: string; jobs: string },
  now: string,
  window: ReleaseWindow,
): { releases: ReleasesCache; failed: string[] } {
  const failed: string[] = [];
  const pick = (kind: "cpi" | "jobs"): string[] => {
    const r = raw[kind];
    if (r.status === "ok" && r.dates) return toReleaseInstants(r.dates, releaseTimeET[kind], now, window);
    failed.push(r.id);
    return cache[kind];
  };
  return { releases: { cpi: pick("cpi"), jobs: pick("jobs") }, failed };
}
