import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pipeline } from "@/config/pipeline";
import { parseObservations, parseReleaseDates } from "@/scripts/readings/observations";

const dir = "tests/fixtures/sources";
const load = (name: string): unknown => JSON.parse(readFileSync(`${dir}/${name}.json`, "utf8"));
const range = (id: keyof typeof pipeline.fred.series) => pipeline.fred.series[id].range as [number, number];

describe("fixtures", () => {
  it("every file parses as JSON", () => {
    const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
    expect(files.length).toBeGreaterThanOrEqual(12);
    for (const f of files) expect(() => JSON.parse(readFileSync(`${dir}/${f}`, "utf8"))).not.toThrow();
  });

  it("every series fixture parses ok within its range", () => {
    for (const id of Object.keys(pipeline.fred.series) as Array<keyof typeof pipeline.fred.series>) {
      const r = parseObservations(load(id), range(id));
      expect(r.status, id).toBe("ok");
    }
  });
});

describe("parseObservations", () => {
  it('skips "." values (holiday gap 2026-11-26) and sorts ascending', () => {
    const r = parseObservations(load("DGS10"), range("DGS10"));
    if (r.status !== "ok") throw new Error("expected ok");
    const dates = r.observations.map((o) => o.date);
    expect(dates).not.toContain("2026-11-26");
    expect(dates).not.toContain("2026-11-20");
    expect([...dates].sort()).toEqual(dates);
    expect(r.observations.at(-1)).toEqual({ date: "2026-12-08", value: 5 });
  });

  it("sorts an unsorted body", () => {
    const body = { observations: [{ date: "2026-12-02", value: "2" }, { date: "2026-12-01", value: "1" }] };
    const r = parseObservations(body, [0, 10]);
    if (r.status !== "ok") throw new Error("expected ok");
    expect(r.observations.map((o) => o.value)).toEqual([1, 2]);
  });

  it("fails on an out-of-range value, and the value is not in the error", () => {
    const r = parseObservations(load("DGS10-out-of-range"), range("DGS10"));
    expect(r.status).toBe("failed");
    if (r.status === "failed") expect(r.error).not.toContain("503");
  });

  it("fails on a malformed body", () => {
    expect(parseObservations(load("malformed"), [0, 20]).status).toBe("failed");
    expect(parseObservations("nope", [0, 20]).status).toBe("failed");
    expect(parseObservations({ observations: [{ date: "x", value: "1" }] }, [0, 20]).status).toBe("failed");
  });

  it("fails on a non-numeric value", () => {
    expect(parseObservations({ observations: [{ date: "2026-12-01", value: "abc" }] }, [0, 20]).status).toBe("failed");
  });

  it("fails with zero valid observations", () => {
    expect(parseObservations({ observations: [] }, [0, 20]).status).toBe("failed");
    expect(parseObservations({ observations: [{ date: "2026-12-01", value: "." }] }, [0, 20]).status).toBe("failed");
  });
});

describe("parseReleaseDates", () => {
  it("returns the dates ascending and unique", () => {
    const r = parseReleaseDates(load("release-cpi"));
    if (r.status !== "ok") throw new Error("expected ok");
    expect(r.dates[0]).toBe("2025-01-15");
    expect(r.dates).toContain("2026-12-10");
    expect([...r.dates].sort()).toEqual(r.dates);
  });

  it("fails on a malformed body or no dates", () => {
    expect(parseReleaseDates(load("malformed")).status).toBe("failed");
    expect(parseReleaseDates({ release_dates: [] }).status).toBe("failed");
  });
});
