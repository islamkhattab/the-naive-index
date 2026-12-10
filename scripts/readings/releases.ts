/**
 * Release dates to UTC instants, with a cache fallback (spec 004 US4, data-model.md "ReleasesCache").
 * FRED returns dates only; the 08:30 ET time comes from `config/events.*.json` and is converted with DST.
 */
import { z } from "zod";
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

const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD");
const ScheduleKind = z.object({ source: z.url(), dates: z.array(IsoDate).min(1) }).strict();

/** `config/releases.2027.json`: published schedules that FRED does not list yet. Dates only; the time is `releaseTimeET`. */
export const StaticReleases = z
  .object({ $comment: z.string(), verifiedAt: IsoDate, cpi: ScheduleKind, jobs: ScheduleKind })
  .strict();

/** Validates the file and returns just the dates. Throws on anything malformed. */
export function parseStaticReleases(json: unknown): { cpi: string[]; jobs: string[] } {
  const parsed = StaticReleases.parse(json);
  return { cpi: parsed.cpi.dates, jobs: parsed.jobs.dates };
}

function inWindow(instants: readonly string[], now: string, window: ReleaseWindow): string[] {
  const from = Date.parse(now) - window.keepPastDays * DAY_MS;
  const to = Date.parse(now) + window.keepFutureDays * DAY_MS;
  return [...new Set(instants)].filter((at) => Date.parse(at) >= from && Date.parse(at) <= to).sort();
}

/**
 * Fresh lists where the fetch worked; the cached list (and the source id in `failed`) where it did not.
 * `staticDates` (BLS's published schedule) is merged in either way: union, de-duplicated, then the window.
 */
export function releasesOrCache(
  raw: { cpi: RawSeries; jobs: RawSeries },
  cache: ReleasesCache,
  releaseTimeET: { cpi: string; jobs: string },
  now: string,
  window: ReleaseWindow,
  staticDates: { cpi: readonly string[]; jobs: readonly string[] } = { cpi: [], jobs: [] },
): { releases: ReleasesCache; failed: string[] } {
  const failed: string[] = [];
  const pick = (kind: "cpi" | "jobs"): string[] => {
    const r = raw[kind];
    if (r.status === "ok" && r.dates) {
      return toReleaseInstants([...r.dates, ...staticDates[kind]], releaseTimeET[kind], now, window);
    }
    failed.push(r.id);
    const extra = toReleaseInstants(staticDates[kind], releaseTimeET[kind], now, window);
    return inWindow([...cache[kind], ...extra], now, window);
  };
  return { releases: { cpi: pick("cpi"), jobs: pick("jobs") }, failed };
}
