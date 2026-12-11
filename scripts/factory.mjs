#!/usr/bin/env node
// Deterministic factory steps (zero tokens). See docs/factory/README.md.
//   node scripts/factory.mjs approve <branch>                 -> {"decision":"MERGE"|"ESCALATE", ...}
//   node scripts/factory.mjs board <stream> <status> [note]   -> updates factory/board.md
//   node scripts/factory.mjs record <stream> <station> '<json>' -> appends to factory/runs/<stream>.json
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const cfg = JSON.parse(readFileSync(`${root}/factory/config.json`, "utf8"));
const git = (...args) => execFileSync("git", ["-C", root, "-c", "core.quotePath=false", ...args], { encoding: "utf8" });
const today = () => new Date().toISOString().slice(0, 10);

const globToRegex = (g) =>
  new RegExp(
    "^" +
      g
        .replace(/[.+^${}()|[\]\\]/g, "\\$&")
        .replace(/\*\*\/?/g, "\u0000")
        .replace(/\*/g, "[^/]*")
        .replace(/\u0000/g, ".*") +
      "$",
    "i", // case-insensitive: macOS filesystems are, so Package.json must still escalate
  );

function approve(branch) {
  if (!branch) throw new Error("usage: approve <branch>");
  const range = `${cfg.base}...${branch}`;
  // NUL-separated, renames off: every touched path (old and new side) is listed verbatim.
  const files = git("diff", "-z", "--no-renames", "--name-only", range).split("\0").filter(Boolean);
  const lines = git("diff", "-z", "--no-renames", "--numstat", range)
    .split("\0")
    .filter(Boolean)
    .reduce((sum, l) => {
      const [a, d] = l.split("\t");
      return sum + (a === "-" ? cfg.maxDiffLines + 1 : Number(a) || 0) + (Number(d) || 0); // binary counts as large
    }, 0);
  const rules = cfg.escalate.map((g) => [g, globToRegex(g)]);
  const hits = files.flatMap((f) => rules.filter(([, re]) => re.test(f)).map(([g]) => `${f} (rule ${g})`));
  const odd = files.filter((f) => !/^[\x21-\x7e]+$/.test(f)).map((f) => `${JSON.stringify(f)} (non-plain-ASCII path)`);
  const reasons = [...hits, ...odd];
  if (lines > cfg.maxDiffLines) reasons.push(`diff is ${lines} lines (> maxDiffLines ${cfg.maxDiffLines})`);
  const result = { branch, base: cfg.base, files: files.length, lines, decision: reasons.length ? "ESCALATE" : "MERGE", reasons };
  console.log(JSON.stringify(result, null, 2));
}

function board(stream, status, note = "") {
  if (!stream || !status) throw new Error("usage: board <stream> <status> [note]");
  const path = `${root}/factory/board.md`;
  const rows = readFileSync(path, "utf8").split("\n");
  let found = false;
  const out = rows.map((row) => {
    const cells = row.split("|").map((c) => c.trim());
    if (cells[1] !== stream) return row;
    found = true;
    const round = status === "building" && cells[4] === "inspecting" ? String(Number(cells[5] || 0) + 1) : cells[5];
    return `| ${cells[1]} | ${cells[2]} | ${cells[3]} | ${status} | ${round} | ${today()} | ${note || cells[7]} |`;
  });
  if (!found) throw new Error(`stream ${stream} not on the board`);
  writeFileSync(path, out.join("\n"));
  console.log(`board: ${stream} -> ${status}`);
}

function record(stream, station, json, ...kv) {
  if (!/^(I0|s[1-9][0-9]*)$/.test(stream ?? "") || !station) throw new Error("usage: record <s1..sN|I0> <station> ['<json>'] [key=value ...]");
  const path = `${root}/factory/runs/${stream}.json`;
  const run = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : { stream, events: [] };
  const extra = Object.fromEntries(kv.map((p) => [p.slice(0, p.indexOf("=")), p.slice(p.indexOf("=") + 1)]));
  // caller data first, trusted fields last so they cannot be overridden
  run.events.push({ ...(json ? JSON.parse(json) : {}), ...extra, at: new Date().toISOString(), station });
  writeFileSync(path, JSON.stringify(run, null, 2) + "\n");
  console.log(`recorded ${station} for ${stream}`);
}

const [cmd, ...args] = process.argv.slice(2);
try {
  const fn = { approve, board, record }[cmd];
  if (!fn) throw new Error("commands: approve | board | record");
  fn(...args);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
