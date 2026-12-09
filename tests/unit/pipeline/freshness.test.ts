import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import holidays from "@/config/holidays.json";
import { checkFresh, ageInTradingDays } from "@/scripts/readings/freshness";

const closed = holidays.closed;

describe("ageInTradingDays", () => {
  it("counts trading days between the board date and now", () => {
    expect(ageInTradingDays("2026-12-08T19:00:00Z", "2026-12-08T22:00:00Z", closed)).toBe(0);
    expect(ageInTradingDays("2026-12-08T19:00:00Z", "2026-12-10T15:00:00Z", closed)).toBe(2);
    expect(ageInTradingDays("2026-12-08T19:00:00Z", "2026-12-11T15:00:00Z", closed)).toBe(3);
  });

  it("does not count a weekend: Friday 16:30 ET checked on Sunday is 0 days old", () => {
    expect(ageInTradingDays("2026-12-11T21:30:00Z", "2026-12-13T15:00:00Z", closed)).toBe(0);
  });

  it("does not count the Thanksgiving holiday", () => {
    expect(ageInTradingDays("2026-11-25T21:30:00Z", "2026-11-27T15:00:00Z", closed)).toBe(1);
  });
});

describe("checkFresh", () => {
  const dir = () => {
    const d = mkdtempSync(join(tmpdir(), "tni-fresh-"));
    cpSync("data/latest.json", join(d, "latest.json"));
    return d;
  };

  it("passes a board 2 trading days old (limit 2)", () => {
    expect(checkFresh({ dataDir: dir(), now: "2026-12-10T15:00:00Z" })).toEqual({ ok: true, ageTradingDays: 2 });
  });

  it("fails a board 3 trading days old", () => {
    expect(checkFresh({ dataDir: dir(), now: "2026-12-11T15:00:00Z" })).toEqual({ ok: false, ageTradingDays: 3 });
  });

  it("fails the Dec 8 fixture checked at 2026-12-14", () => {
    expect(checkFresh({ dataDir: dir(), now: "2026-12-14T15:00:00Z" }).ok).toBe(false);
  });

  it("throws when there is no latest.json (nothing to prove fresh)", () => {
    const empty = mkdtempSync(join(tmpdir(), "tni-fresh-"));
    expect(() => checkFresh({ dataDir: empty, now: "2026-12-10T15:00:00Z" })).toThrow(/latest\.json/);
  });

  it("names latest.json when it is not JSON", () => {
    const dir = mkdtempSync(join(tmpdir(), "tni-fresh-"));
    writeFileSync(join(dir, "latest.json"), "<html>");
    expect(() => checkFresh({ dataDir: dir, now: "2026-12-10T15:00:00Z" })).toThrow(/latest\.json is not valid JSON/);
  });
});

describe("npm run data -- --check-fresh", () => {
  const run = (...args: string[]) => spawnSync("npx", ["tsx", "scripts/build-data.ts", ...args], { encoding: "utf8" });

  it("exits 0 when fresh and 1 when old", () => {
    // Both clocks are in the past, so the CLI's "--now must not be in the future" rule is not involved.
    const d = mkdtempSync(join(tmpdir(), "tni-fresh-"));
    cpSync("data/latest.json", join(d, "latest.json")); // asOf 2026-12-08T19:00:00Z
    expect(run("--check-fresh", "--data-dir", d, "--now", "2026-12-08T22:00:00Z").status).toBe(0);
    const board = JSON.parse(readFileSync(join(d, "latest.json"), "utf8"));
    writeFileSync(join(d, "latest.json"), JSON.stringify({ ...board, asOf: "2026-11-02T19:00:00Z" }));
    const old = run("--check-fresh", "--data-dir", d, "--now", "2026-12-08T22:00:00Z");
    expect(old.status).toBe(1);
    expect(old.stderr).toMatch(/trading days old/);
  }, 30_000);

  it("rejects a --now in the future", () => {
    const d = mkdtempSync(join(tmpdir(), "tni-fresh-"));
    cpSync("data/latest.json", join(d, "latest.json"));
    const r = run("--check-fresh", "--data-dir", d, "--now", "2999-01-01T00:00:00Z");
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/future/);
  }, 30_000);
});
