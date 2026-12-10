import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pipeline } from "@/config/pipeline";
import { buildBoard } from "@/lib/board";
import { BoardInput } from "@/lib/schema";
import type { RawSeries } from "@/scripts/fetch";
import { parseReleaseDates } from "@/scripts/readings/observations";
import { nextReleaseText } from "@/scripts/readings/compute";
import { parseStaticReleases, releasesOrCache, staticScheduleWarnings, toReleaseInstants } from "@/scripts/readings/releases";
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

describe("static release schedule (UAT: FRED lists no future CPI dates yet)", () => {
  const NOW_UAT = "2026-12-10T16:00:00Z";
  const timeET = { cpi: "08:30", jobs: "08:30" };
  const pastOnly = ["2026-10-15", "2026-11-13", "2026-12-10"];
  const staticDates = parseStaticReleases(JSON.parse(readFileSync("config/releases.2027.json", "utf8")));

  it("the shipped file validates: 12 ascending dates per kind, a verifiedAt and https sources", () => {
    for (const kind of ["cpi", "jobs"] as const) {
      expect(staticDates[kind]).toHaveLength(12);
      expect([...staticDates[kind]].sort()).toEqual(staticDates[kind]);
    }
    expect(staticDates.cpi[0]).toBe("2027-01-13");
    expect(staticDates.jobs[0]).toBe("2027-01-08");
  });

  it("rejects a malformed file", () => {
    const ok = JSON.parse(readFileSync("config/releases.2027.json", "utf8"));
    expect(() => parseStaticReleases({ ...ok, cpi: { ...ok.cpi, dates: ["2027-1-13"] } })).toThrow();
    expect(() => parseStaticReleases({ ...ok, verifiedAt: "yesterday" })).toThrow();
    expect(() => parseStaticReleases({ ...ok, cpi: { ...ok.cpi, source: "not a url" } })).toThrow();
    expect(() => parseStaticReleases({ ...ok, extra: 1 })).toThrow();
  });

  it("with only past FRED dates the next CPI is 2027-01-13T13:30Z (EST), and the CPI tile is dated", () => {
    const { releases, failed } = releasesOrCache(
      { cpi: raw("release:cpi", pastOnly), jobs: raw("release:jobs", pastOnly) },
      { cpi: [], jobs: [] },
      timeET,
      NOW_UAT,
      cfg,
      staticDates,
    );
    expect(failed).toEqual([]);
    expect(releases.cpi).toContain("2027-01-13T13:30:00Z");
    expect(releases.cpi.filter((at) => at > NOW_UAT)[0]).toBe("2027-01-13T13:30:00Z");
    expect(releases.jobs.filter((at) => at > NOW_UAT)[0]).toBe("2027-01-08T13:30:00Z");
    expect(nextReleaseText(releases, NOW_UAT).cpi).toContain("Jan 13");
    expect(cpiTile(releases)).toMatchObject({ at: "2027-01-13T13:30:00Z", tier: 1 });
  });

  it("F4 DST: a static CPI date on 2027-04-13 is 12:30Z (EDT), January is 13:30Z (EST)", () => {
    const { releases } = releasesOrCache(
      { cpi: raw("release:cpi", pastOnly), jobs: raw("release:jobs", pastOnly) },
      { cpi: [], jobs: [] },
      timeET,
      NOW_UAT,
      cfg,
      staticDates,
    );
    expect(releases.cpi).toContain("2027-04-13T12:30:00Z");
    expect(releases.cpi).toContain("2027-01-13T13:30:00Z");
  });

  it("F1: static dates only fill after the latest FRED date, so a rescheduled release never sits beside a stale one", () => {
    // BLS said 2027-03-10; FRED has moved it to 03-11. Nothing static may appear on or before 03-11.
    const { releases, staticUsed } = releasesOrCache(
      { cpi: raw("release:cpi", [...pastOnly, "2027-03-11"]), jobs: raw("release:jobs", pastOnly) },
      { cpi: [], jobs: [] },
      timeET,
      NOW_UAT,
      cfg,
      staticDates,
    );
    expect(releases.cpi).toContain("2027-03-11T13:30:00Z");
    expect(releases.cpi).not.toContain("2027-03-10T13:30:00Z");
    expect(releases.cpi).not.toContain("2027-01-13T13:30:00Z");
    expect(releases.cpi.filter((at) => at > "2027-03-11T13:30:00Z")[0]).toBe("2027-04-13T12:30:00Z");
    expect(staticUsed).toEqual(["cpi", "jobs"]);
  });

  it("F1 on the cache path: the latest cached date wins the same way", () => {
    const { releases } = releasesOrCache(
      { cpi: raw("release:cpi", null), jobs: raw("release:jobs", null) },
      { cpi: ["2026-12-10T13:30:00Z", "2027-03-11T13:30:00Z"], jobs: [] },
      timeET,
      NOW_UAT,
      cfg,
      staticDates,
    );
    expect(releases.cpi).not.toContain("2027-03-10T13:30:00Z");
    expect(releases.cpi).toContain("2027-03-11T13:30:00Z");
    expect(releases.cpi.filter((at) => at > "2027-03-11T13:30:00Z")[0]).toBe("2027-04-13T12:30:00Z");
  });

  it("F2: staticUsed is empty when FRED already covers every static date", () => {
    const { staticUsed } = releasesOrCache(
      { cpi: raw("release:cpi", ["2028-01-01"]), jobs: raw("release:jobs", ["2028-01-01"]) },
      { cpi: [], jobs: [] },
      timeET,
      "2027-12-20T16:00:00Z",
      cfg,
      staticDates,
    );
    expect(staticUsed).toEqual([]);
  });

  it("F2: warns, without failing, when a kind has under 60 days of static schedule left", () => {
    expect(staticScheduleWarnings(staticDates, NOW_UAT, 60)).toEqual([]);
    const w = staticScheduleWarnings(staticDates, "2027-10-20T16:00:00Z", 60);
    expect(w).toHaveLength(2);
    expect(w[0]).toMatch(/cpi.*2027-12-10.*config\/releases\.2027\.json/);
    expect(w[1]).toMatch(/jobs.*2027-12-03/);
    expect(staticScheduleWarnings(staticDates, "2027-10-20T16:00:00Z", 30)).toEqual([]);
  });

  it("also applies when the fetch failed and the cache has only past dates", () => {
    const { releases, failed } = releasesOrCache(
      { cpi: raw("release:cpi", null), jobs: raw("release:jobs", null) },
      { cpi: ["2026-11-13T13:30:00Z", "2026-12-10T13:30:00Z"], jobs: ["2026-12-04T13:30:00Z"] },
      timeET,
      NOW_UAT,
      cfg,
      staticDates,
    );
    expect(failed).toEqual(["release:cpi", "release:jobs"]);
    expect(releases.cpi.filter((at) => at > NOW_UAT)[0]).toBe("2027-01-13T13:30:00Z");
    expect(releases.cpi).toContain("2026-12-10T13:30:00Z");
    expect(cpiTile(releases)).toMatchObject({ at: "2027-01-13T13:30:00Z" });
  });

  it("de-duplicates dates FRED already lists and keeps the existing window", () => {
    const { releases } = releasesOrCache(
      { cpi: raw("release:cpi", ["2027-01-13", "2030-01-01"]), jobs: raw("release:jobs", ["2027-01-08"]) },
      { cpi: [], jobs: [] },
      timeET,
      NOW_UAT,
      cfg,
      staticDates,
    );
    expect(releases.cpi.filter((at) => at === "2027-01-13T13:30:00Z")).toHaveLength(1);
    expect(releases.cpi).not.toContain("2030-01-01T13:30:00Z");
    expect(releases.cpi.every((at) => Date.parse(at) <= Date.parse(NOW_UAT) + cfg.keepFutureDays * 86_400_000)).toBe(true);
    expect(releases.cpi).toEqual([...releases.cpi].sort());
  });

  function cpiTile(releases: { cpi: string[]; jobs: string[] }) {
    const fixture = JSON.parse(readFileSync("data/fixtures/dec8/readings.json", "utf8"));
    const input = BoardInput.parse({ ...fixture, now: NOW_UAT, nextRefresh: "2026-12-10T16:30:00Z", releases, human: { spy: null, aiTrade: null, hySpread: null } });
    return buildBoard(input, [], engineConfig()).events.find((e) => e.id === "cpi");
  }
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
