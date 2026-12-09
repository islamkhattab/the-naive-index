/** `npm run cards` end to end in a temp dir (contracts/render-cards-cli.md). */
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { allUnread } from "./fixtures";

function run(...args: string[]) {
  return spawnSync("npx", ["tsx", "scripts/render-cards.tsx", ...args], { encoding: "utf8", cwd: process.cwd() });
}

describe("render-cards CLI", () => {
  it("renders three PNGs and a manifest, then reports up to date", () => {
    const out = path.join(mkdtempSync(path.join(tmpdir(), "cards-")), "out");
    const first = run("--out", out);
    expect(first.status, first.stderr).toBe(0);
    expect(first.stdout).toMatch(/og\.png 1200x630 \d+B/);
    expect(first.stdout).toMatch(/age-well\.png 1200x675/);
    expect(first.stdout).toMatch(/receipt\.png 1080x1080/);
    expect(readdirSync(out).sort()).toEqual(["age-well.png", "manifest.json", "og.png", "receipt.png"]);
    const manifest = JSON.parse(readFileSync(path.join(out, "manifest.json"), "utf8"));
    expect(Object.keys(manifest.files).sort()).toEqual(["age-well", "og", "receipt"]);
    const second = run("--out", out);
    expect(second.status).toBe(0);
    expect(second.stdout).toContain("cards up to date");
  }, 90_000);

  it("exits 1 and writes nothing when every scored signal is unread", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "cards-"));
    const input = path.join(dir, "latest.json");
    writeFileSync(input, JSON.stringify(allUnread));
    const out = path.join(dir, "out");
    const r = run("--in", input, "--out", out);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("No featured signal: every scored signal is unread");
    expect(existsSync(out)).toBe(false);
  }, 60_000);

  it("exits 1 on an invalid board", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "cards-"));
    const input = path.join(dir, "latest.json");
    writeFileSync(input, JSON.stringify({ nope: true }));
    const r = run("--in", input, "--out", path.join(dir, "out"));
    expect(r.status).toBe(1);
  }, 60_000);
});
