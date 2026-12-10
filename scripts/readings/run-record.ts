/**
 * The run record (spec 004 data-model.md "RunRecord", research R13): printed to stdout and appended to
 * `$GITHUB_STEP_SUMMARY`, never committed. Every error is redacted. Pure.
 */
import type { HumanReadId, Latest, SignalId } from "@/lib/schema";
import { redact } from "@/scripts/fetch";

export type Outcome = "ok" | "partial" | "skipped" | "fatal";
export type SourceStatus = { id: string; status: "ok" | "failed"; error?: string };

export type RunRecord = {
  startedAt: string;
  endedAt: string;
  mode: "scheduled" | "manual";
  slot: string | null;
  outcome: Outcome;
  sources: SourceStatus[];
  fallback: SignalId[];
  staleSignals: SignalId[];
  human: HumanReadId | null;
  /** Which release kinds used BLS static dates, and warnings that the static schedule is about to run out. Set by live runs that got that far. */
  staticReleases?: { used: Array<"cpi" | "jobs">; warnings: string[] };
  /** Skipped runs only: why the gate said no. */
  reason?: string;
  /** Fatal runs only: the redacted reason. */
  error?: string;
};

export type RunRecordInput = Omit<RunRecord, "staleSignals" | "error" | "reason"> & { board: Latest | null; error?: string; reason?: string };

export function buildRunRecord(input: RunRecordInput): RunRecord {
  const { board, error, reason, sources, ...rest } = input;
  const record: RunRecord = {
    startedAt: rest.startedAt,
    endedAt: rest.endedAt,
    mode: rest.mode,
    slot: rest.slot,
    outcome: rest.outcome,
    sources: sources.map((s) => (s.error === undefined ? { id: s.id, status: s.status } : { id: s.id, status: s.status, error: redact(s.error) })),
    fallback: rest.fallback,
    staleSignals: board ? board.signals.filter((s) => s.stale).map((s) => s.id) : [],
    human: rest.human,
  };
  if (rest.staticReleases !== undefined) record.staticReleases = rest.staticReleases;
  if (reason !== undefined) record.reason = reason;
  if (error !== undefined) record.error = redact(error);
  return record;
}

/** The exit codes of contracts/data-cli-live.md. */
export function exitCodeOf(outcome: Outcome): number {
  return { ok: 0, partial: 3, skipped: 10, fatal: 1 }[outcome];
}

/** A Markdown summary for the Actions run page: one row per source. */
export function toStepSummary(record: RunRecord): string {
  const rows = record.sources.map((s) => `| ${s.id} | ${s.status} | ${s.error ?? ""} |`);
  return [
    `### Data refresh: ${record.outcome}`,
    "",
    `- Mode: ${record.mode}${record.slot ? `, slot ${record.slot}` : ""}`,
    `- Started ${record.startedAt}, ended ${record.endedAt}`,
    `- Signals on a fallback reading: ${record.fallback.join(", ") || "none"}`,
    `- Signals marked stale: ${record.staleSignals.join(", ") || "none"}`,
    `- Human reading: ${record.human ?? "none"}`,
    ...(record.staticReleases
      ? [
          `- Static release dates used for: ${record.staticReleases.used.join(", ") || "none"}`,
          ...record.staticReleases.warnings.map((w) => `- Warning: ${w}`),
        ]
      : []),
    ...(record.reason ? [`- Skipped: ${record.reason}`] : []),
    ...(record.error ? [`- Error: ${record.error}`] : []),
    "",
    "| Source | Status | Error |",
    "|---|---|---|",
    ...rows,
    "",
  ].join("\n");
}
