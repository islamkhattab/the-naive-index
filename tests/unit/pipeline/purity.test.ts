/** Purity and secrecy guards for the pipeline (spec 004, constitution principles 4 and 5, CLAUDE.md rules 5 and 9). */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function files(dir: string, ext = /\.(ts|tsx)$/): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path, ext) : ext.test(name) ? [path] : [];
  });
}
const src = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const pure = [...files("scripts/readings"), "scripts/schedule.ts"];

describe("pure pipeline modules", () => {
  it("covers the files it should", () => {
    expect(pure.length).toBeGreaterThanOrEqual(14);
  });

  it("never read the clock", () => {
    for (const f of pure) {
      expect(src(f), f).not.toMatch(/Date\.now\(/);
      expect(src(f), f).not.toMatch(/new Date\(\s*\)/);
    }
  });

  it("do no network I/O and read no secrets", () => {
    for (const f of pure) {
      expect(src(f), f).not.toMatch(/\bfetch\(/);
      expect(src(f), f).not.toMatch(/process\.env/);
    }
  });
});

describe("secrets stay on the server side", () => {
  it("no app, component or lib file imports scripts/ or reads a secret", () => {
    for (const f of [...files("app"), ...files("components"), ...files("lib")]) {
      const code = src(f);
      expect(code, f).not.toMatch(/from ["']@\/scripts\//);
      expect(code, f).not.toMatch(/from ["'](\.\.\/)+scripts\//);
      expect(code, f).not.toMatch(/FRED_API_KEY|CLOUDFLARE_API_TOKEN|CLOUDFLARE_ACCOUNT_ID/);
    }
  });

  it("scripts/fetch.ts never logs", () => {
    expect(src("scripts/fetch.ts")).not.toMatch(/console\./);
  });

  it("only scripts/build-data.ts and scripts/fetch.ts (a message) mention the secret names", () => {
    const mentions = [...files("scripts"), ...files("config")].filter((f) => /FRED_API_KEY|CLOUDFLARE_API_TOKEN/.test(src(f)));
    expect(mentions.sort()).toEqual(["scripts/build-data.ts", "scripts/fetch.ts"]);
  });

  it("no source file contains a hard-coded key-like literal", () => {
    for (const f of [...files("scripts"), ...files("config")]) {
      expect(src(f), f).not.toMatch(/api_key=[0-9a-f]{16,}/i);
    }
  });
});
