/**
 * "The whole checklist" view model (spec 006). Pure: no React, no I/O, no clock.
 * Every guard throws, so a bad config fails `next build` instead of shipping a wrong receipt.
 */
import { compareByWeight, fill, formatDate, type EvidenceCopy } from "@/components/evidence-model";
import type { site } from "@/config/site";
import { isUnread } from "@/lib/board";
import { checkSignalsConfig, indexFromScores } from "@/lib/score";
import { SUMMARY_MAX, type Latest, type SignalConfig, type Status } from "@/lib/schema";

export type LedgerCopy = typeof site.ledger;

type RowBase = {
  id: string;
  label: string;
  summary: string;
  weightLabel: string;
  /** Signed score (+2, −1, 0) or the dash for context and never-read rows. */
  scoreLabel: string;
  scoreSrLabel: string;
  /** True when the row has a score and counts in the sum. */
  scored: boolean;
  valueLabel: string;
  sourceUrl: string | null; // null only while the signal is unread
  sourceName: string;
  status: Status;
};

/** Never read wins over stale, as on the card: an unread row has no as-of label and is never stale. */
export type ChecklistRow =
  | (RowBase & { unread: false; asOfLabel: string; stale: boolean })
  | (RowBase & { unread: true; asOfLabel: null; stale: false });

export type ChecklistModel = {
  rows: ChecklistRow[];
  totalLabel: string;
  showNeverReadNote: boolean;
  mathLines: string[];
  /** The one-line sum under the table; ends at the same index the board shows. */
  sumLine: string;
};

const MATH_LINES = 4;
const MINUS = "\u2212";

function signedScore(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `${MINUS}${-n}` : "0";
}

/** Weighted average to 2 decimals from integer basis points, with a real minus and never "−0.00". */
function averageLabel(sumBp: number, totalBp: number): string {
  const hundredths = Math.round((sumBp * 100) / totalBp);
  const abs = Math.abs(hundredths);
  const text = `${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
  return hundredths < 0 ? `${MINUS}${text}` : text;
}

export function checklistModel(
  board: Latest,
  configs: readonly SignalConfig[],
  ctx: { copy: LedgerCopy; evidenceCopy: EvidenceCopy; staleTradingDays: number },
): ChecklistModel {
  const { copy, evidenceCopy, staleTradingDays } = ctx;
  if (copy.mathLines.length !== MATH_LINES) {
    throw new Error(`The math footer needs exactly ${MATH_LINES} lines, got ${copy.mathLines.length}`);
  }

  const problems = checkSignalsConfig(configs);
  if (problems.length > 0) throw new Error(`Signal config is invalid: ${problems.join("; ")}`);

  const cmp = compareByWeight(configs);
  const members = configs
    .filter((c) => c.scoring.kind !== "event")
    .map((config) => {
      const signal = board.signals.find((s) => s.id === config.id);
      if (!signal) throw new Error(`Signal ${config.id} has a config entry but is missing from the board`);
      const expected = config.scoring.kind === "context" || config.scoring.kind === "event" ? config.scoring.kind : "scored";
      if (signal.kind !== expected) {
        throw new Error(`Signal ${config.id}: board kind "${signal.kind}" does not match config kind "${config.scoring.kind}"`);
      }
      return { config, signal };
    })
    .sort((a, b) => cmp(a.config.id, b.config.id));

  const scoredSumBp = members.filter((m) => m.signal.kind === "scored").reduce((n, m) => n + m.config.weightBp, 0);

  // Same population as lib/board.ts: scored signals with a score; never-read ones are left out and the rest rescaled.
  const counted = members.filter((m) => m.signal.kind === "scored" && m.signal.score !== null);
  const sumBp = counted.reduce((n, m) => n + (m.signal.score as number) * m.config.weightBp, 0);
  const countedBp = counted.reduce((n, m) => n + m.config.weightBp, 0);
  const sumLine = fill(copy.sumLine, {
    avg: averageLabel(sumBp, countedBp),
    index: indexFromScores(counted.map((m) => ({ score: m.signal.score, weightBp: m.config.weightBp }))),
  });

  const rows = members.map(({ config, signal }): ChecklistRow => {
    const summary = config.summary;
    if (!summary || summary.trim() === "" || summary.length > SUMMARY_MAX) {
      throw new Error(`Signal ${config.id} needs a summary of 1-${SUMMARY_MAX} characters`);
    }
    const base = {
      id: config.id,
      label: config.label,
      summary,
      weightLabel: signal.kind === "context" ? copy.contextOnly : fill(copy.weight, { pct: config.weightBp / 100 }),
      ...scoreCells(signal.kind, signal.score, copy),
      sourceUrl: signal.source.url,
      sourceName: signal.source.name,
      status: signal.status,
    };
    if (isUnread(signal) || signal.asOf === null) {
      return { ...base, valueLabel: evidenceCopy.notReadYet, unread: true, asOfLabel: null, stale: false };
    }
    if (signal.source.url === null) {
      throw new Error(`Signal ${config.id} was read (as of ${signal.asOf}) but its source has no url`);
    }
    return {
      ...base,
      valueLabel: signal.display,
      unread: false,
      asOfLabel: fill(evidenceCopy.asOf, { date: formatDate(signal.asOf) }),
      stale: signal.stale,
    };
  });

  return {
    rows,
    sumLine,
    totalLabel: fill(copy.total, { pct: scoredSumBp / 100 }),
    showNeverReadNote: members.some((m) => m.signal.kind === "scored" && m.signal.asOf === null),
    mathLines: copy.mathLines.map((line) => fill(line, { days: staleTradingDays })),
  };
}

function scoreCells(kind: string, score: number | null, copy: LedgerCopy) {
  if (kind === "scored" && score !== null) return { scoreLabel: signedScore(score), scoreSrLabel: signedScore(score), scored: true };
  return { scored: false, scoreLabel: copy.scoreNone, scoreSrLabel: kind === "context" ? copy.scoreContextLabel : copy.scoreUnreadLabel };
}
