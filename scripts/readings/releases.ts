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
 * `staticDates` (BLS's published schedule) only fills dates strictly after the latest date that list has for the
 * kind, so FRED (or the cache) always has the last word and a rescheduled release never sits next to a stale one.
 * `staticUsed` names the kinds where at least one static date made it into the result.
 */
export function releasesOrCache(
  raw: { cpi: RawSeries; jobs: RawSeries },
  cache: ReleasesCache,
  releaseTimeET: { cpi: string; jobs: string },
  now: string,
  window: ReleaseWindow,
  staticDates: { cpi: readonly string[]; jobs: readonly string[] } = { cpi: [], jobs: [] },
): { releases: ReleasesCache; failed: string[]; staticUsed: Array<"cpi" | "jobs"> } {
  const failed: string[] = [];
  const staticUsed: Array<"cpi" | "jobs"> = [];
  const pick = (kind: "cpi" | "jobs"): string[] => {
    const r = raw[kind];
    const fresh = r.status === "ok" && r.dates !== undefined;
    if (!fresh) failed.push(r.id);
    const known = fresh ? [...new Set(r.dates!.map((d) => etToUtc(d, releaseTimeET[kind])))] : [...cache[kind]];
    // Only dates inside the window count: an odd far-future date must not hide the whole static schedule.
    const latest = inWindow(known, now, window).reduce((max, at) => Math.max(max, Date.parse(at)), -Infinity);
    const filler = [...new Set(staticDates[kind].map((d) => etToUtc(d, releaseTimeET[kind])))].filter((at) => Date.parse(at) > latest);
    const out = inWindow([...known, ...filler], now, window);
    if (filler.some((at) => out.includes(at))) staticUsed.push(kind);
    return out;
  };
  const releases = { cpi: pick("cpi"), jobs: pick("jobs") };
  return { releases, failed, staticUsed };
}

/** One warning per kind whose last static date is under `minDays` ahead of `now` (time to refresh the file). */
export function staticScheduleWarnings(
  staticDates: { cpi: readonly string[]; jobs: readonly string[] },
  now: string,
  minDays: number,
): string[] {
  return (["cpi", "jobs"] as const).flatMap((kind) => {
    const last = [...staticDates[kind]].sort().at(-1);
    if (last === undefined) return [];
    const daysLeft = (Date.parse(`${last}T00:00:00Z`) - Date.parse(now)) / DAY_MS;
    return daysLeft < minDays
      ? [`static release schedule for ${kind} ends ${last} (${Math.floor(daysLeft)} days ahead, under ${minDays}): refresh config/releases.2027.json from bls.gov`]
      : [];
  });
}
