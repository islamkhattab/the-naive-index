/**
 * Guard tests for .github/workflows/refresh.yml (spec 004 contracts/refresh-workflow.md).
 * The file is read as text (no YAML dependency). `actionlint` lints it separately (tasks T033).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const text = readFileSync(".github/workflows/refresh.yml", "utf8");
const lines = text.split("\n");

/** The step blocks of the single job, each starting at a 6-space `- ` line. */
const steps: string[] = text
  .slice(text.indexOf("    steps:"))
  .split(/\n(?= {6}- )/)
  .slice(1);
const stepNamed = (name: string): string => {
  const found = steps.find((s) => new RegExp(`^ {6}- name: ${name}\\b`).test(s));
  if (!found) throw new Error(`no step named "${name}"`);
  return found;
};
const indexOfStep = (name: string) => steps.indexOf(stepNamed(name));

/** The text of every `run:` body (a block scalar or a one-liner). */
function runBodies(): string[] {
  const bodies: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(\s*)(?:- )?run:\s*(.*)$/);
    if (!m) continue;
    if (/^[|>]/.test(m[2])) {
      const indent = m[1].length;
      const body: string[] = [];
      for (let j = i + 1; j < lines.length && (lines[j].trim() === "" || lines[j].search(/\S/) > indent); j++) body.push(lines[j]);
      bodies.push(body.join("\n"));
    } else bodies.push(m[2]);
  }
  return bodies;
}

describe("refresh.yml triggers", () => {
  it("runs on cron 7,37 13-22 UTC on weekdays", () => {
    expect(text).toMatch(/schedule:\s*\n\s*- cron: "7,37 13-22 \* \* 1-5"/);
  });

  it("has workflow_dispatch with the 5 typed inputs, signal defaulting to none", () => {
    const dispatch = text.slice(text.indexOf("  workflow_dispatch:"), text.indexOf("\npermissions:"));
    for (const input of ["signal", "score", "trend", "note", "link"]) expect(dispatch).toMatch(new RegExp(`\\n {6}${input}:`));
    expect(dispatch).toMatch(/signal:[\s\S]*?type: choice[\s\S]*?options:[\s\S]*?- none[\s\S]*?- spy[\s\S]*?- aiTrade[\s\S]*?- hySpread[\s\S]*?default: none/);
    expect(dispatch).toMatch(/score:[\s\S]*?type: choice/);
    expect(dispatch).toMatch(/trend:[\s\S]*?type: choice[\s\S]*?- toward[\s\S]*?- flat[\s\S]*?- away/);
  });

  it("runs on pushes to main", () => {
    expect(text).toMatch(/\n {2}push:\s*\n {4}branches: \[main\]/);
  });
});

describe("refresh.yml job settings", () => {
  it("serialises runs without cancelling one in progress", () => {
    expect(text).toMatch(/concurrency:\s*\n\s*group: refresh\s*\n\s*cancel-in-progress: false/);
  });

  it("grants only contents: write", () => {
    expect(text.match(/^\s*permissions:/gm)).toHaveLength(1);
    expect(text).toMatch(/^permissions:\s*\n {2}contents: write\s*\n(?!\s+\w)/m);
  });

  it("times out after 5 minutes on ubuntu-latest", () => {
    expect(text).toContain("timeout-minutes: 5");
    expect(text).toContain("runs-on: ubuntu-latest");
  });

  it("pins every action to a 40-character commit SHA", () => {
    const uses = lines.filter((l) => /^\s*(- )?uses:/.test(l));
    expect(uses.length).toBeGreaterThanOrEqual(3);
    for (const l of uses) expect(l).toMatch(/uses: [\w.-]+\/[\w.-]+@[0-9a-f]{40}\s+# v\d/);
  });
});

describe("refresh.yml script-injection and secret hygiene", () => {
  it("never puts ${{ inputs.* }} or ${{ secrets.* }} inside a run: body", () => {
    const bodies = runBodies();
    expect(bodies.length).toBeGreaterThan(5);
    for (const b of bodies) {
      expect(b).not.toMatch(/\$\{\{\s*inputs\./);
      expect(b).not.toMatch(/\$\{\{\s*secrets\./);
      expect(b).not.toMatch(/\$\{\{\s*github\.event\./);
    }
  });

  it("passes the dispatch inputs and secrets through env only", () => {
    const data = stepNamed("Fetch and score");
    for (const [v, input] of [["HUMAN_SIGNAL", "signal"], ["HUMAN_SCORE", "score"], ["HUMAN_TREND", "trend"], ["HUMAN_NOTE", "note"], ["HUMAN_LINK", "link"]]) {
      expect(data).toMatch(new RegExp(`${v}: \\$\\{\\{ inputs\\.${input} \\}\\}`));
    }
    expect(data).toMatch(/FRED_API_KEY: \$\{\{ secrets\.FRED_API_KEY \}\}/);
  });

  it("never echoes a secret", () => {
    for (const b of runBodies()) expect(b).not.toMatch(/echo[^\n]*\$\{?(FRED_API_KEY|CLOUDFLARE_API_TOKEN|CLOUDFLARE_ACCOUNT_ID|GITHUB_TOKEN)\b/);
  });
});

describe("refresh.yml step order", () => {
  const order = [
    "Check secrets are present",
    "Fetch and score",
    "Check the board is fresh",
    "Build",
    "Scan for secrets",
    "Commit data",
    "Deploy",
    "Fail if a source failed",
  ];

  it("is data, check-fresh, build, secret scan, commit, deploy, fail-if-partial", () => {
    const at = order.map(indexOfStep);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(new Set(at).size).toBe(order.length);
  });

  it("checks secrets before the data step", () => {
    expect(indexOfStep("Check secrets are present")).toBeLessThan(indexOfStep("Fetch and score"));
  });

  it("renders the cards, only when scripts/render-cards.tsx exists, before the build", () => {
    const cards = stepNamed("Render share cards");
    expect(cards).toContain("[ -f scripts/render-cards.tsx ]");
    expect(indexOfStep("Render share cards")).toBeLessThan(indexOfStep("Build"));
  });

  it("commits data only on main", () => {
    const commit = stepNamed("Commit data");
    expect(commit).toContain("github.ref == 'refs/heads/main'");
    expect(commit).toContain("github.event_name != 'push'");
  });

  it("applies the freshness guard to production (main) deploys", () => {
    const fresh = stepNamed("Check the board is fresh");
    expect(fresh).toContain("github.ref == 'refs/heads/main'");
    expect(fresh).toContain("--check-fresh");
  });

  it("fails the job last, when a source failed", () => {
    const last = steps[steps.length - 1];
    expect(last).toContain("name: Fail if a source failed");
    expect(last).toContain("steps.data.outputs.partial == 'true'");
    expect(last).toContain("exit 1");
  });

  it("skips every step after the data step when the run was skipped", () => {
    for (const name of order.slice(2, -1).concat(["Render share cards"])) {
      expect(stepNamed(name), name).toContain("steps.data.outputs.skip != 'true'");
    }
  });
});

describe("refresh.yml secrets-present step (FR-008)", () => {
  const step = () => stepNamed("Check secrets are present");

  it("fails when either Cloudflare secret is empty", () => {
    expect(step()).toContain('[ -n "$CLOUDFLARE_API_TOKEN" ]');
    expect(step()).toContain('[ -n "$CLOUDFLARE_ACCOUNT_ID" ]');
  });

  it("requires FRED_API_KEY on every event except push", () => {
    expect(step()).toContain('[ -n "$FRED_API_KEY" ]');
    expect(step()).toMatch(/GITHUB_EVENT_NAME" != "push"/);
  });

  it("reads the values from env only", () => {
    expect(step()).toMatch(/CLOUDFLARE_API_TOKEN: \$\{\{ secrets\.CLOUDFLARE_API_TOKEN \}\}/);
  });
});

describe("refresh.yml deploy", () => {
  it("uses the pinned wrangler with a project from a job-level constant", () => {
    const deploy = stepNamed("Deploy");
    expect(deploy).toContain("npx --no-install wrangler pages deploy out");
    expect(deploy).toContain('--project-name="$PAGES_PROJECT"');
    expect(deploy).toContain('--commit-hash="$GITHUB_SHA"');
    expect(text).toMatch(/\n {4}env:\s*\n {6}PAGES_PROJECT: /);
  });
});
