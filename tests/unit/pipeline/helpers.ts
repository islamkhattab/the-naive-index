import { readFileSync } from "node:fs";
import holidays from "@/config/holidays.json";
import { pipeline } from "@/config/pipeline";
import { scoring } from "@/config/scoring";
import type { ReadingCtx } from "@/scripts/readings/format";
import { parseObservations, type Observation } from "@/scripts/readings/observations";

/** Observations of a recorded fixture, parsed with the configured range. */
export function fixtureObs(id: keyof typeof pipeline.fred.series): Observation[] {
  const body = JSON.parse(readFileSync(`tests/fixtures/sources/${id}.json`, "utf8"));
  const r = parseObservations(body, pipeline.fred.series[id].range);
  if (r.status !== "ok") throw new Error(`fixture ${id} is invalid`);
  return r.observations;
}

export const ctx: ReadingCtx = {
  closed: holidays.closed,
  lookbackTradingDays: scoring.lookbackTradingDays,
  sparkLength: scoring.sparkLength,
  readings: pipeline.readings,
  nextRelease: "Dec 10, 8:30am",
};

// ---- an engine config like scripts/build-data.ts builds, for tests that call buildBoard directly ----
import events from "@/config/events.2026-2027.json";
import { engineTuning } from "@/config/scoring";
import { site } from "@/config/site";
import { HUMAN_READING_TTL_DAYS, signals } from "@/config/signals.config";
import { zones } from "@/config/zones";
import type { EngineConfig } from "@/lib/board";
import { EventsConfig, HolidaysConfig, OverridesConfig, ScoringConfig } from "@/lib/schema";

export function engineConfig(mode: "live" | "fixture" = "live"): EngineConfig {
  return {
    signals,
    zones,
    holidays: HolidaysConfig.parse(holidays),
    events: EventsConfig.parse(events),
    overrides: OverridesConfig.parse({ signals: {}, verdict: null }),
    scoring: ScoringConfig.parse(scoring),
    humanTtlDays: HUMAN_READING_TTL_DAYS,
    notReadYet: site.evidence.notReadYet,
    tuning: engineTuning,
    mode,
  };
}

// ---- recorded sources as `fetchAll` would return them, and a fetch that serves them ----
import type { RawSeries } from "@/scripts/fetch";
import { parseReleaseDates } from "@/scripts/readings/observations";

const readFixture = (name: string): string => readFileSync(`tests/fixtures/sources/${name}.json`, "utf8");

export function rawFromFixtures(): Record<string, RawSeries> {
  const out: Record<string, RawSeries> = {};
  for (const id of Object.keys(pipeline.fred.series) as Array<keyof typeof pipeline.fred.series>) {
    out[id] = { id, status: "ok", observations: fixtureObs(id) };
  }
  for (const kind of ["cpi", "jobs"] as const) {
    const parsed = parseReleaseDates(JSON.parse(readFixture(`release-${kind}`)));
    if (parsed.status !== "ok") throw new Error("bad release fixture");
    out[`release:${kind}`] = { id: `release:${kind}`, status: "ok", observations: [], dates: parsed.dates };
  }
  return out;
}

/** A fetch that serves the recorded fixtures. `overrides` replaces the response for a series id or `release:cpi`. */
export function fixtureFetch(overrides: Record<string, () => Response | Promise<Response>> = {}): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const u = new URL(String(input));
    const key = u.pathname.endsWith("/release/dates")
      ? `release:${u.searchParams.get("release_id") === "10" ? "cpi" : "jobs"}`
      : (u.searchParams.get("series_id") as string);
    if (overrides[key]) return overrides[key]();
    const file = key.startsWith("release:") ? `release-${key.slice(8)}` : key;
    return new Response(readFixture(file), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
}
