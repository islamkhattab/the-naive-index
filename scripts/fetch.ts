/**
 * FRED fetching (spec 004, escalate path): observations and release dates, with a timeout, a bounded
 * retry and `api_key` redaction. `fetch` is injected so tests never touch the network.
 * Secrets rule (CLAUDE.md 9): this file never logs, and no error, result or thrown message may contain
 * the key. Every message is scrubbed with `scrub`.
 * Series, ranges and limits come from config/pipeline.ts (principle 3).
 */
import { pipeline } from "@/config/pipeline";
import { parseObservations, parseReleaseDates, type Observation } from "@/scripts/readings/observations";
import type { PipelineConfig } from "@/scripts/readings/pipeline-config";

export type RawSeries = {
  /** A FRED series id, or `release:cpi` / `release:jobs`. */
  id: string;
  status: "ok" | "failed";
  observations: Observation[];
  /** Release dates, ascending (release lists only). */
  dates?: string[];
  /** Redacted. Set only when the status is `failed`. */
  error?: string;
};

export type FredConfig = PipelineConfig["fred"];
export type FetchDeps = {
  apiKey: string;
  fetchImpl: typeof fetch;
  /** The run clock, an ISO instant. Used for `observation_start`. */
  now: string;
  /** Test seam for the backoff wait. */
  sleep?: (ms: number) => Promise<void>;
  /** Test seam for the timeout and retry settings. */
  cfg?: FredConfig;
};

const DAY_MS = 86_400_000;
const REDACTED = "REDACTED";

/** Replaces the `api_key` query value of every URL in `text`. */
export function redact(text: string): string {
  return text.replace(/(api_key=)[^&\s"'#)]*/g, `$1${REDACTED}`);
}

/** `redact`, then every occurrence of the raw key itself. */
export function scrub(text: string, apiKey: string): string {
  const cleaned = redact(text);
  return apiKey === "" ? cleaned : cleaned.split(apiKey).join(REDACTED);
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const failed = (id: string, error: string): RawSeries => ({ id, status: "failed", observations: [], error });

type Outcome = { body: unknown } | { error: string };

function isAbort(error: unknown): boolean {
  const name = error instanceof Error || error instanceof DOMException ? error.name : "";
  return name === "TimeoutError" || name === "AbortError";
}

/** One GET with the timeout, retrying network errors, timeouts, 429 and 5xx. */
async function getJson(url: string, deps: FetchDeps, cfg: FredConfig): Promise<Outcome> {
  const sleep = deps.sleep ?? defaultSleep;
  let last = "no attempt was made";
  for (let attempt = 0; attempt <= cfg.retries; attempt++) {
    if (attempt > 0) await sleep(cfg.backoffMs[attempt - 1] ?? cfg.backoffMs.at(-1) ?? 0);
    try {
      const res = await deps.fetchImpl(url, { signal: AbortSignal.timeout(cfg.timeoutMs) });
      if (res.status === 429 || res.status >= 500) {
        last = `HTTP ${res.status}`;
        continue;
      }
      if (!res.ok) return { error: `HTTP ${res.status}` };
      try {
        return { body: await res.json() };
      } catch (error) {
        // The timeout signal also covers reading the body: an abort here is a timeout, and is retried.
        if (!isAbort(error)) return { error: "response is not JSON" };
        last = `timed out after ${cfg.timeoutMs} ms`;
      }
    } catch (error) {
      last = isAbort(error)
        ? `timed out after ${cfg.timeoutMs} ms`
        : `network error: ${scrub(error instanceof Error ? error.message : String(error), deps.apiKey)}`;
    }
  }
  return { error: `${last} (after ${cfg.retries + 1} attempts)` };
}

function isoDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export async function fetchSeries(id: string, deps: FetchDeps): Promise<RawSeries> {
  const cfg: FredConfig = deps.cfg ?? pipeline.fred;
  const series = cfg.series[id];
  if (!series) return failed(id, "unknown series");
  const params = new URLSearchParams({
    series_id: id,
    api_key: deps.apiKey,
    file_type: "json",
    observation_start: isoDate(Date.parse(deps.now) - series.lookbackDays * DAY_MS),
    sort_order: "asc",
  });
  const out = await getJson(`${cfg.baseUrl}/series/observations?${params}`, deps, cfg);
  if ("error" in out) return failed(id, scrub(`${id}: ${out.error}`, deps.apiKey));
  const parsed = parseObservations(out.body, series.range);
  if (parsed.status === "failed") return failed(id, scrub(`${id}: ${parsed.error}`, deps.apiKey));
  return { id, status: "ok", observations: parsed.observations };
}

export async function fetchReleaseDates(kind: "cpi" | "jobs", deps: FetchDeps): Promise<RawSeries> {
  const cfg: FredConfig = deps.cfg ?? pipeline.fred;
  const id = `release:${kind}`;
  const params = new URLSearchParams({
    release_id: String(cfg.releases[kind]),
    api_key: deps.apiKey,
    file_type: "json",
    include_release_dates_with_no_data: "true",
    // FRED defaults realtime_start to Jan 1 of the current year, which in January drops last year's
    // releases; start at the oldest date the release window keeps.
    realtime_start: isoDate(Date.parse(deps.now) - cfg.releases.keepPastDays * DAY_MS),
    sort_order: "desc",
    limit: String(cfg.releases.limit),
  });
  const out = await getJson(`${cfg.baseUrl}/release/dates?${params}`, deps, cfg);
  if ("error" in out) return failed(id, scrub(`${id}: ${out.error}`, deps.apiKey));
  const parsed = parseReleaseDates(out.body);
  if (parsed.status === "failed") return failed(id, scrub(`${id}: ${parsed.error}`, deps.apiKey));
  return { id, status: "ok", observations: [], dates: parsed.dates };
}

/** All 8 series and both release lists, in parallel. `failSources` skips a call (the SC-002 drill). */
export async function fetchAll(deps: FetchDeps & { failSources: readonly string[] }): Promise<Record<string, RawSeries>> {
  if (deps.apiKey === "") throw new Error("FRED_API_KEY is not set");
  const cfg: FredConfig = deps.cfg ?? pipeline.fred;
  const drill = (id: string): RawSeries | null => (deps.failSources.includes(id) ? failed(id, "forced to fail (drill)") : null);
  const jobs: Array<Promise<RawSeries>> = [
    ...Object.keys(cfg.series).map((id) => Promise.resolve(drill(id) ?? fetchSeries(id, deps))),
    ...(["cpi", "jobs"] as const).map((k) => Promise.resolve(drill(`release:${k}`) ?? fetchReleaseDates(k, deps))),
  ];
  const results = await Promise.all(jobs);
  return Object.fromEntries(results.map((r) => [r.id, r]));
}
