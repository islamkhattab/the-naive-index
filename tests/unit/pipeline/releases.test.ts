import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pipeline } from "@/config/pipeline";
import { buildBoard } from "@/lib/board";
import { BoardInput } from "@/lib/schema";
import type { RawSeries } from "@/scripts/fetch";
import { parseReleaseDates } from "@/scripts/readings/observations";
import { releasesOrCache, toReleaseInstants } from "@/scripts/readings/releases";
import { engineConfig } from "./helpers";

const NOW = "2026-12-09T14:37:00Z";
const cfg = pipeline.fred.releases;
const datesOf = (name: string): string[] => {
  const r = parseReleaseDates(JSON.parse(readFileSync(`tests/fixtures/sources/${name}.json`, "utf8")));
  if (r.status !== "ok") throw new Error("bad fixture");
  return r.dates;
};
const raw = (id: string, dates: string[] | null): RawSeries =>
  dates ? { id, status: "ok", observations: [], dates } : { id, status: "failed", observations: [], error: "boom" };

describe("toReleaseInstants", () => {
  it("makes 08:30 ET instants: 13:30Z in December, 12:30Z in July", () => {
    expect(toReleaseInstants(["2026-12-10", "2027-07-14"], "08:30", NOW, cfg)).toEqual(["2026-12-10T13:30:00Z", "2027-07-14T12:30:00Z"]);
  });

  it("keeps only dates within [now - keepPastDays, now + keepFutureDays], sorted", () => {
    const out = toReleaseInstants(datesOf("release-cpi"), "08:30", NOW, cfg);
    expect(out).toEqual(["2026-10-15T12:30:00Z", "2026-11-13T13:30:00Z", "2026-12-10T13:30:00Z", "2027-01-13T13:30:00Z"]);
    // 2025-01-15 is too old and 2028-06-14 is too far ahead
  });
});

describe("releasesOrCache", () => {
  const cache = { cpi: ["2026-12-10T13:30:00Z"], jobs: ["2027-01-08T13:30:00Z"] };

  it("uses the fresh lists when both fetches worked", () => {
    const r = releasesOrCache({ cpi: raw("release:cpi", datesOf("release-cpi")), jobs: raw("release:jobs", datesOf("release-jobs")) }, cache, { cpi: "08:30", jobs: "08:30" }, NOW, cfg);
    expect(r.failed).toEqual([]);
    expect(r.releases.jobs).toEqual(["2026-10-02T12:30:00Z", "2026-11-06T13:30:00Z", "2026-12-04T13:30:00Z", "2027-01-08T13:30:00Z"]);
  });

  it("falls back to the cache for a failed fetch and reports the source (US4-AS2)", () => {
    const r = releasesOrCache({ cpi: raw("release:cpi", null), jobs: raw("release:jobs", datesOf("release-jobs")) }, cache, { cpi: "08:30", jobs: "08:30" }, NOW, cfg);
    expect(r.failed).toEqual(["release:cpi"]);
    expect(r.releases.cpi).toEqual(cache.cpi);
    expect(r.releases.jobs.length).toBe(4);
  });

  it("feeds buildBoard: next CPI at tier 1 plus the static FOMC date (US4-AS1)", () => {
    const { releases } = releasesOrCache({ cpi: raw("release:cpi", datesOf("release-cpi")), jobs: raw("release:jobs", datesOf("release-jobs")) }, cache, { cpi: "08:30", jobs: "08:30" }, NOW, cfg);
    const fixture = JSON.parse(readFileSync("data/fixtures/dec8/readings.json", "utf8"));
    const input = BoardInput.parse({ ...fixture, now: NOW, nextRefresh: "2026-12-09T16:30:00Z", releases, human: { spy: null, aiTrade: null, hySpread: null } });
    const board = buildBoard(input, [], engineConfig());
    const byId = Object.fromEntries(board.events.map((e) => [e.id, e]));
    expect(byId.cpi).toMatchObject({ at: "2026-12-10T13:30:00Z", tier: 1 });
    // Jobs is a context tile with no event tile of its own, so the engine lists only CPI and FOMC (001).
    expect(byId.jobs).toBeUndefined();
    expect(input.releases.jobs).toContain("2027-01-08T13:30:00Z");
    expect(byId.fomc.at).toBe("2026-12-09T19:00:00Z");
  });
});
