/**
 * One-off, offline: rewrite history.json under the current cpi and breakeven10 rules (v3, 2026-12-31).
 *
 *   npx tsx scripts/rescore-history.ts --in <history.json> --out <path> [--ref origin/data]
 *
 * Reads git (the raw inputs of each run live in the data branch's commits) and writes only --out. It never
 * commits or pushes.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { engineTuning } from "@/config/scoring";
import { signals } from "@/config/signals.config";
import { zones } from "@/config/zones";
import { History, Latest } from "@/lib/schema";
import { rescoreHistory, type Change, type Snapshot } from "@/scripts/readings/rescore";
import { ReadingsCache } from "@/scripts/readings/store";

const USAGE = "usage: --in <history.json> --out <path> [--ref <git ref, default origin/data>]";

export function runRescore(opts: { inPath: string; outPath: string; ref: string; repoDir: string }): Change[] {
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: opts.repoDir, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const show = (commit: string, file: string): unknown => JSON.parse(git("show", `${commit}:${file}`));

  // Newest first: when two commits share an asOf, the later one is what history.json holds.
  const commits = new Map<string, string>();
  for (const commit of git("log", "--format=%H", opts.ref, "--").split("\n").filter(Boolean)) {
    const { asOf } = show(commit, "latest.json") as { asOf: string };
    if (!commits.has(asOf)) commits.set(asOf, commit);
  }
  const snapshotFor = (asOf: string): Snapshot | null => {
    const commit = commits.get(asOf);
    if (commit === undefined) return null;
    return {
      latest: Latest.parse(show(commit, "latest.json")),
      readings: ReadingsCache.parse(show(commit, "readings.json")),
    };
  };

  // Work on the raw JSON so untouched entries keep their exact bytes; the schema only validates.
  const raw = JSON.parse(readFileSync(opts.inPath, "utf8")) as History;
  History.parse(raw);
  const { history, changes } = rescoreHistory(raw, snapshotFor, { signals, zones, since: engineTuning.scoringSince });
  History.parse(history);
  writeFileSync(opts.outPath, JSON.stringify(history, null, 2) + "\n");
  return changes;
}

function main(args: string[]): number {
  const flags: Record<string, string> = { "--ref": "origin/data" };
  for (let i = 0; i < args.length; i += 2) {
    const [name, value] = [args[i], args[i + 1]];
    if (!["--in", "--out", "--ref"].includes(name) || value === undefined || value.startsWith("-")) {
      console.error(USAGE);
      return 2;
    }
    flags[name] = value;
  }
  if (!flags["--in"] || !flags["--out"]) {
    console.error(USAGE);
    return 2;
  }
  try {
    const changes = runRescore({ inPath: flags["--in"], outPath: flags["--out"], ref: flags["--ref"], repoDir: process.cwd() });
    console.log(["asOf                  old  new", ...changes.map((c) => `${c.asOf}  ${String(c.before).padStart(3)}  ${String(c.after).padStart(3)}`)].join("\n"));
    return 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

if (process.argv[1]?.endsWith("rescore-history.ts")) process.exit(main(process.argv.slice(2)));
