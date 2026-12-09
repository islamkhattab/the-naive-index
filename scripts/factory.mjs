#!/usr/bin/env node
// Deterministic factory steps (zero tokens). See docs/factory/README.md.
//   node scripts/factory.mjs approve <branch>                 -> {"decision":"MERGE"|"ESCALATE", ...}
//   node scripts/factory.mjs board <stream> <status> [note]   -> updates factory/board.md
//   node scripts/factory.mjs record <stream> <station> '<json>' -> appends to factory/runs/<stream>.json
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const cfg = JSON.parse(readFileSync(`${root}/factory/config.json`, "utf8"));
const git = (...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8" });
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
  );

function approve(branch) {
  if (!branch) throw new Error("usage: approve <branch>");
  const range = `${cfg.base}...${branch}`;
  const files = git("diff", "--name-only", range).split("\n").filter(Boolean);
  const lines = git("diff", "--numstat", range)
    .split("\n")
    .filter(Boolean)
    .reduce((sum, l) => {
      const [a, d] = l.split("\t");
      return sum + (Number(a) || 0) + (Number(d) || 0);
    }, 0);
  const rules = cfg.escalate.map((g) => [g, globToRegex(g)]);
  const hits = files.flatMap((f) => rules.filter(([, re]) => re.test(f)).map(([g]) => `${f} (rule ${g})`));
  const reasons = [...hits];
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

function record(stream, station, json) {
  if (!stream || !station) throw new Error("usage: record <stream> <station> '<json>'");
  const path = `${root}/factory/runs/${stream}.json`;
  const run = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : { stream, events: [] };
  run.events.push({ at: new Date().toISOString(), station, ...(json ? JSON.parse(json) : {}) });
  writeFileSync(path, JSON.stringify(run, null, 2) + "\n");
  console.log(`recorded ${station} for ${stream}`);
}

const [cmd, ...args] = process.argv.slice(2);
try {
  ({ approve, board, record })[cmd]?.(...args) ?? (() => { throw new Error("commands: approve | board | record"); })();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
