/**
 * One-off, offline: rewrite the data branch's history.json under the current cpi and breakeven10 rules
 * (v3, 2026-12-31).
 *
 *   npx tsx scripts/rescore-history.ts --out <path> [--ref <commit, default origin/data>]
 *
 * History and raw inputs are all read from one commit of --ref, so the output cannot drop a board that the
 * branch has. It writes only --out and never commits or pushes.
 */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { engineTuning } from "@/config/scoring";
import { signals } from "@/config/signals.config";
import { zones } from "@/config/zones";
import { History, Latest } from "@/lib/schema";
import { rescoreHistory, type Change, type Snapshot } from "@/scripts/readings/rescore";
import { ReadingsCache } from "@/scripts/readings/store";

const USAGE = "usage: --out <path> [--ref <commit, default origin/data>]";

export function runRescore(opts: { outPath: string; ref: string; repoDir: string }): { commit: string; changes: Change[] } {
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: opts.repoDir, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const show = (commit: string, file: string): unknown => JSON.parse(git("show", `${commit}:${file}`));

  // Resolved once, so a ref that moves during the run cannot mix two states.
  const head = git("rev-parse", "--verify", `${opts.ref}^{commit}`).trim();

  // Newest first: when two commits share an asOf, the later one is what history.json holds.
  const commits = new Map<string, string>();
  for (const commit of git("log", "--format=%H", head, "--").split("\n").filter(Boolean)) {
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
  const raw = show(head, "history.json") as History;
  History.parse(raw);
  const { asOf } = show(head, "latest.json") as { asOf: string };
  const newest = raw.map((e) => e.asOf).sort().at(-1);
  if (newest !== asOf) {
    throw new Error(`${head}: history.json's newest entry (${newest}) is not the board in latest.json (${asOf})`);
  }
  const { history, changes } = rescoreHistory(raw, snapshotFor, { signals, zones, since: engineTuning.scoringSince });
  History.parse(history);
  writeFileSync(opts.outPath, JSON.stringify(history, null, 2) + "\n");
  return { commit: head, changes };
}

function main(args: string[]): number {
  const flags: Record<string, string> = { "--ref": "origin/data" };
  for (let i = 0; i < args.length; i += 2) {
    const [name, value] = [args[i], args[i + 1]];
    if (!["--out", "--ref"].includes(name) || value === undefined || value.startsWith("-")) {
      console.error(USAGE);
      return 2;
    }
    flags[name] = value;
  }
  if (!flags["--out"]) {
    console.error(USAGE);
    return 2;
  }
  try {
    const { commit, changes } = runRescore({ outPath: flags["--out"], ref: flags["--ref"], repoDir: process.cwd() });
    console.log([`from commit ${commit}`, "asOf                  old  new", ...changes.map((c) => `${c.asOf}  ${String(c.before).padStart(3)}  ${String(c.after).padStart(3)}`)].join("\n"));
    return 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

if (process.argv[1]?.endsWith("rescore-history.ts")) process.exit(main(process.argv.slice(2)));
