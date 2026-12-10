import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { runFixture, unknownArgument } from "@/scripts/build-data";

const tmp = () => mkdtempSync(join(tmpdir(), "naive-index-"));
const golden = readFileSync("data/latest.json", "utf8");
let latestBefore = "";
beforeAll(() => {
  latestBefore = readFileSync("data/latest.json", "utf8");
});

const run = (...args: string[]) =>
  spawnSync("npx", ["tsx", "scripts/build-data.ts", ...args], { encoding: "utf8", cwd: process.cwd() });

describe("runFixture", () => {
  it("writes a latest.json equal to data/latest.json", async () => {
    const outDir = tmp();
    const board = await runFixture({ fixtureDir: "data/fixtures/dec8", outDir });
    expect(board.index).toBe(45);
    expect(readFileSync(join(outDir, "latest.json"), "utf8")).toBe(golden);
    expect(readdirSync(outDir)).toEqual(["latest.json"]);
  });

  it("rejects an invalid reading and writes nothing", async () => {
    const dir = tmp();
    cpSync("data/fixtures/dec8", dir, { recursive: true });
    const readings = JSON.parse(readFileSync(join(dir, "readings.json"), "utf8"));
    readings.readings.yield10.value = "five";
    writeFileSync(join(dir, "readings.json"), JSON.stringify(readings));
    const outDir = tmp();
    await expect(runFixture({ fixtureDir: dir, outDir })).rejects.toThrow();
    expect(existsSync(join(outDir, "latest.json"))).toBe(false);
  });
});

describe("npm run data -- --fixture", () => {
  it("exits 0 and writes latest.json to --out", () => {
    const outDir = tmp();
    const r = run("--fixture", "--out", outDir);
    expect(r.status, r.stderr).toBe(0);
    expect(readFileSync(join(outDir, "latest.json"), "utf8")).toBe(golden);
  });

  it("exits 2 without --fixture", () => {
    const r = run("--out", tmp());
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/usage: --fixture/); // live mode landed with 004 (s4 HR-4)
  });

  it("rejects an unknown argument and writes nothing (SF4)", () => {
    const outDir = tmp();
    const r = run("--fixture", "--out", outDir, "--fixtur");
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/unknown argument "--fixtur"/);
    expect(existsSync(join(outDir, "latest.json"))).toBe(false);
  });

  it("prints a stack for an error that is not a validation error (SF9)", () => {
    const r = run("--fixture", "--fixture-dir", join(tmp(), "missing"), "--out", tmp());
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/ENOENT/);
    expect(r.stderr).toMatch(/\n\s+at /);
  });

  it("exits 1 and writes nothing for an invalid fixture", () => {
    const dir = tmp();
    cpSync("data/fixtures/dec8", dir, { recursive: true });
    writeFileSync(join(dir, "human.json"), "{}");
    const outDir = tmp();
    const r = run("--fixture", "--fixture-dir", dir, "--out", outDir);
    expect(r.status).toBe(1);
    expect(r.stderr).not.toMatch(/\n\s+at /); // a validation error is a message, not a stack
    expect(existsSync(join(outDir, "latest.json"))).toBe(false);
  });

  it("leaves data/latest.json untouched", () => {
    expect(readFileSync("data/latest.json", "utf8")).toBe(latestBefore);
  });
});

describe("unknownArgument", () => {
  it("accepts the known flags and their values", () => {
    expect(unknownArgument(["--fixture", "--fixture-dir", "a", "--out", "b"])).toBeUndefined();
    expect(unknownArgument([])).toBeUndefined();
  });
  it("names the first unknown token, including a stray positional", () => {
    expect(unknownArgument(["--fixture", "--live"])).toBe("--live");
    expect(unknownArgument(["--fixture", "extra"])).toBe("extra");
    expect(unknownArgument(["--out", "x", "--oops", "--fixture"])).toBe("--oops");
  });
});
