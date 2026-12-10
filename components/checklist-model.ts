/**
 * "The whole checklist" view model (spec 006). Pure: no React, no I/O, no clock.
 * Every guard throws, so a bad config fails `next build` instead of shipping a wrong receipt.
 */
import { compareByWeight, fill, formatDate, type EvidenceCopy } from "@/components/evidence-model";
import type { site } from "@/config/site";
import { isUnread } from "@/lib/board";
import { checkSignalsConfig } from "@/lib/score";
import { SUMMARY_MAX, type Latest, type SignalConfig, type Status } from "@/lib/schema";

export type LedgerCopy = typeof site.ledger;

type RowBase = {
  id: string;
  label: string;
  summary: string;
  weightLabel: string;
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
};

const MATH_LINES = 4;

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
    totalLabel: fill(copy.total, { pct: scoredSumBp / 100 }),
    showNeverReadNote: members.some((m) => m.signal.kind === "scored" && m.signal.asOf === null),
    mathLines: copy.mathLines.map((line) => fill(line, { days: staleTradingDays })),
  };
}
