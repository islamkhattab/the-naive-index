import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { pipeline } from "@/config/pipeline";
import { fetchAll, fetchReleaseDates, fetchSeries, redact, scrub, type FetchDeps } from "@/scripts/fetch";

const KEY = "TEST_KEY_do_not_use_0123456789";
const NOW = "2026-12-09T14:37:00Z";
const fixture = (name: string) => readFileSync(`tests/fixtures/sources/${name}.json`, "utf8");
const ok = (body: string) => new Response(body, { status: 200, headers: { "content-type": "application/json" } });

/** Serves the recorded fixtures by series id or release id. */
function routed(): typeof fetch {
  return vi.fn(async (input: RequestInfo | URL) => {
    const u = new URL(String(input));
    if (u.pathname.endsWith("/series/observations")) return ok(fixture(u.searchParams.get("series_id") as string));
    if (u.pathname.endsWith("/release/dates")) return ok(fixture(u.searchParams.get("release_id") === "10" ? "release-cpi" : "release-jobs"));
    return new Response("not found", { status: 404 });
  }) as unknown as typeof fetch;
}

const deps = (fetchImpl: typeof fetch, extra: Partial<FetchDeps> = {}): FetchDeps => ({
  apiKey: KEY,
  fetchImpl,
  now: NOW,
  sleep: async () => {},
  ...extra,
});

describe("redact", () => {
  it("replaces the api_key value", () => {
    expect(redact(`https://x.test/a?series_id=DGS2&api_key=${KEY}&file_type=json`)).toBe(
      "https://x.test/a?series_id=DGS2&api_key=REDACTED&file_type=json",
    );
    expect(redact("https://x.test/a?api_key=abc")).toBe("https://x.test/a?api_key=REDACTED");
  });
});

describe("scrub", () => {
  it("removes the raw key anywhere, not only after api_key=", () => {
    expect(scrub(`token ${KEY} leaked`, KEY)).toBe("token REDACTED leaked");
    expect(scrub("nothing here", "")).toBe("nothing here");
  });
});

describe("fetchSeries", () => {
  it("sends the request parameters from research R2", async () => {
    const f = routed();
    const r = await fetchSeries("DGS10", deps(f));
    expect(r.status).toBe("ok");
    const url = new URL(String((f as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0]));
    expect(`${url.origin}${url.pathname}`).toBe("https://api.stlouisfed.org/fred/series/observations");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      series_id: "DGS10",
      api_key: KEY,
      file_type: "json",
      observation_start: "2026-10-10", // now minus the 60-day lookback
      sort_order: "asc",
    });
  });

  it("uses the lookback of each series", async () => {
    const f = routed();
    await fetchSeries("CPIAUCSL", deps(f));
    const url = new URL(String((f as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0]));
    expect(url.searchParams.get("observation_start")).toBe("2024-11-09"); // 760 days before 2026-12-09
  });

  it("retries up to 3 attempts on a 5xx and backs off by config", async () => {
    const sleep = vi.fn(async (_ms: number) => {});
    const f = vi.fn().mockResolvedValueOnce(new Response("", { status: 500 })).mockResolvedValueOnce(new Response("", { status: 503 })).mockResolvedValueOnce(ok(fixture("DGS10")));
    const r = await fetchSeries("DGS10", deps(f as unknown as typeof fetch, { sleep }));
    expect(r.status).toBe("ok");
    expect(f).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls.map((c) => c[0])).toEqual([1_000, 3_000]);
  });

  it("retries a 429 and a network error", async () => {
    const f = vi.fn().mockResolvedValueOnce(new Response("", { status: 429 })).mockRejectedValueOnce(new TypeError("fetch failed")).mockResolvedValueOnce(ok(fixture("DGS10")));
    const r = await fetchSeries("DGS10", deps(f as unknown as typeof fetch));
    expect(r.status).toBe("ok");
    expect(f).toHaveBeenCalledTimes(3);
  });

  it("fails after the last attempt", async () => {
    const f = vi.fn(async () => new Response("", { status: 500 }));
    const r = await fetchSeries("DGS10", deps(f as unknown as typeof fetch));
    expect(r.status).toBe("failed");
    expect(f).toHaveBeenCalledTimes(3);
    expect(r.error).toMatch(/500/);
    expect(r.observations).toEqual([]);
  });

  it("does not retry a 400", async () => {
    const f = vi.fn(async () => new Response("bad", { status: 400 }));
    const r = await fetchSeries("DGS10", deps(f as unknown as typeof fetch));
    expect(r.status).toBe("failed");
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("fails on a timeout", async () => {
    const hang = vi.fn(
      (_url: unknown, init?: RequestInit) =>
        new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(init.signal?.reason))),
    );
    const cfg = { ...pipeline.fred, timeoutMs: 20, retries: 0 };
    const r = await fetchSeries("DGS10", deps(hang as unknown as typeof fetch, { cfg }));
    expect(r.status).toBe("failed");
    expect(r.error).toMatch(/timed out/i);
  });

  it("fails on an invalid body without leaking the bad value", async () => {
    const r = await fetchSeries("DGS10", deps((async () => ok(fixture("DGS10-out-of-range"))) as unknown as typeof fetch));
    expect(r.status).toBe("failed");
    expect(JSON.stringify(r)).not.toContain("503");
  });

  it("retries a timeout that fires while the body is being read", async () => {
    const abortingBody = () =>
      ({ status: 200, ok: true, json: async () => Promise.reject(new DOMException("The operation timed out.", "TimeoutError")) }) as unknown as Response;
    const f = vi.fn().mockResolvedValueOnce(abortingBody()).mockResolvedValueOnce(ok(fixture("DGS10")));
    const r = await fetchSeries("DGS10", deps(f as unknown as typeof fetch));
    expect(r.status).toBe("ok");
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("reports a body-read timeout on the last attempt as timed out", async () => {
    const f = vi.fn(async () => ({ status: 200, ok: true, json: async () => Promise.reject(new DOMException("aborted", "AbortError")) }) as unknown as Response);
    const r = await fetchSeries("DGS10", deps(f as unknown as typeof fetch, { cfg: { ...pipeline.fred, retries: 1 } }));
    expect(r.status).toBe("failed");
    expect(r.error).toMatch(/timed out/);
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("fails on a body that is not JSON", async () => {
    const r = await fetchSeries("DGS10", deps((async () => ok("<html>")) as unknown as typeof fetch));
    expect(r.status).toBe("failed");
  });

  it("never puts the key in an error, even when the network error echoes the URL", async () => {
    const f = vi.fn(async (url: RequestInfo | URL) => {
      throw new Error(`request to ${String(url)} failed, reason: connect ECONNREFUSED`);
    });
    const r = await fetchSeries("DGS10", deps(f as unknown as typeof fetch));
    expect(r.status).toBe("failed");
    expect(JSON.stringify(r)).not.toContain(KEY);
    expect(r.error).toContain("api_key=REDACTED");
  });
});

describe("fetchReleaseDates", () => {
  it("asks for the next dates too, and returns them", async () => {
    const f = routed();
    const r = await fetchReleaseDates("cpi", deps(f));
    expect(r.id).toBe("release:cpi");
    expect(r.status).toBe("ok");
    expect(r.dates).toContain("2026-12-10");
    const url = new URL(String((f as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0]));
    expect(Object.fromEntries(url.searchParams)).toEqual({
      release_id: "10",
      api_key: KEY,
      file_type: "json",
      include_release_dates_with_no_data: "true",
      realtime_start: "2026-08-11", // now minus keepPastDays (120)
      sort_order: "desc",
      limit: "24",
    });
  });

  it("in early January still asks for last year's releases (FRED's default realtime_start is Jan 1)", async () => {
    const f = routed();
    await fetchReleaseDates("jobs", deps(f, { now: "2027-01-05T14:37:00Z" }));
    const url = new URL(String((f as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0]));
    expect(url.searchParams.get("realtime_start")).toBe("2026-09-07");
  });
});

describe("fetchAll", () => {
  it("starts all 10 calls in parallel", () => {
    const f = vi.fn(() => new Promise<Response>(() => {})); // never settles
    void fetchAll({ ...deps(f as unknown as typeof fetch), failSources: [] });
    expect(f).toHaveBeenCalledTimes(10);
  });

  it("returns the 8 series and 2 release lists", async () => {
    const all = await fetchAll({ ...deps(routed()), failSources: [] });
    expect(Object.keys(all).sort()).toEqual(
      [...Object.keys(pipeline.fred.series), "release:cpi", "release:jobs"].sort(),
    );
    expect(Object.values(all).every((s) => s.status === "ok")).toBe(true);
  });

  it("skips the call for a failSource and reports it failed", async () => {
    const f = routed();
    const all = await fetchAll({ ...deps(f), failSources: ["DGS10", "release:jobs"] });
    expect(all.DGS10.status).toBe("failed");
    expect(all["release:jobs"].status).toBe("failed");
    expect((f as unknown as ReturnType<typeof vi.fn>).mock.calls).toHaveLength(8);
    expect(all.DGS2.status).toBe("ok");
  });

  it("keeps the key out of every result", async () => {
    const f = vi.fn(async (url: RequestInfo | URL) => {
      throw new Error(`boom ${String(url)}`);
    });
    const all = await fetchAll({ ...deps(f as unknown as typeof fetch), failSources: [] });
    expect(JSON.stringify(all)).not.toContain(KEY);
  });

  it("throws, without the key, when there is no key", async () => {
    await expect(fetchAll({ ...deps(routed(), { apiKey: "" }), failSources: [] })).rejects.toThrow("FRED_API_KEY is not set");
  });
});
