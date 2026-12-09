/** `npm run cards` end to end in a temp dir (contracts/render-cards-cli.md). */
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { mkdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { inputsHash } from "../../../scripts/render-cards";
import { NO_FEATURED_MESSAGE } from "@/lib/featured";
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

  it("re-renders when the recorded input hash no longer matches", () => {
    const out = path.join(mkdtempSync(path.join(tmpdir(), "cards-")), "out");
    expect(run("--out", out).status).toBe(0);
    const mf = path.join(out, "manifest.json");
    const m = JSON.parse(readFileSync(mf, "utf8"));
    expect(m.inputsSha256).toMatch(/^[0-9a-f]{64}$/);
    writeFileSync(mf, JSON.stringify({ ...m, inputsSha256: "stale" }));
    const again = run("--out", out);
    expect(again.status, again.stderr).toBe(0);
    expect(again.stdout).not.toContain("cards up to date");
    expect(again.stdout).toContain("rendered 3 cards");
  }, 120_000);

  it("exits 1 and writes nothing when every scored signal is unread", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "cards-"));
    const input = path.join(dir, "latest.json");
    writeFileSync(input, JSON.stringify(allUnread));
    const out = path.join(dir, "out");
    const r = run("--in", input, "--out", out);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain(NO_FEATURED_MESSAGE);
    expect(existsSync(out)).toBe(false);
  }, 60_000);

  it("exits 1 with usage on an unknown flag and writes nothing", () => {
    const out = path.join(mkdtempSync(path.join(tmpdir(), "cards-")), "out");
    const r = run("--bogus", "x", "--out", out);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("Usage: npm run cards");
    expect(existsSync(out)).toBe(false);
  }, 60_000);

  it("exits 1 with usage when a flag has no value", () => {
    const r = run("--out");
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("Usage: npm run cards");
  }, 60_000);

  it("exits 1 on an invalid board", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "cards-"));
    const input = path.join(dir, "latest.json");
    writeFileSync(input, JSON.stringify({ nope: true }));
    const r = run("--in", input, "--out", path.join(dir, "out"));
    expect(r.status).toBe(1);
  }, 60_000);
});

describe("inputsHash", () => {
  function tree() {
    const root = mkdtempSync(path.join(tmpdir(), "inputs-"));
    for (const d of ["config", "cards", "assets/fonts"]) mkdirSync(path.join(root, d), { recursive: true });
    for (const f of ["config/cards.ts", "config/site.ts", "config/signals.config.ts", "cards/OgCard.tsx", "cards/model.ts", "assets/fonts/a.ttf"]) writeFileSync(path.join(root, f), f);
    return root;
  }
  it("is stable and changes when any input changes", () => {
    const root = tree();
    const base = inputsHash(root);
    expect(inputsHash(root)).toBe(base);
    for (const f of ["config/cards.ts", "config/site.ts", "config/signals.config.ts", "cards/OgCard.tsx", "cards/model.ts", "assets/fonts/a.ttf"]) {
      const file = path.join(root, f);
      const before = readFileSync(file, "utf8");
      writeFileSync(file, `${before} changed`);
      expect(inputsHash(root), f).not.toBe(base);
      writeFileSync(file, before);
      expect(inputsHash(root)).toBe(base);
    }
  });
});
