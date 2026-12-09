/**
 * "The whole checklist" view model (spec 006). Pure: no React, no I/O, no clock.
 * Every guard throws, so a bad config fails `next build` instead of shipping a wrong receipt.
 */
import { compareByWeight, fill, formatDate, type EvidenceCopy } from "@/components/evidence-model";
import type { site } from "@/config/site";
import type { Latest, SignalConfig, Status } from "@/lib/schema";

export type LedgerCopy = typeof site.ledger;

export type ChecklistRow = {
  id: string;
  label: string;
  summary: string;
  weightLabel: string;
  valueLabel: string;
  asOfLabel: string | null; // null: never read
  sourceUrl: string | null; // null: never read human signal
  sourceName: string;
  status: Status;
  unread: boolean;
  stale: boolean; // never read wins over stale, as on the card
};

export type ChecklistModel = {
  rows: ChecklistRow[];
  totalLabel: string;
  showNeverReadNote: boolean;
  mathLines: string[];
};

const MATH_LINES = 4;
const SUMMARY_MAX = 80;

export function checklistModel(
  board: Latest,
  configs: readonly SignalConfig[],
  ctx: { copy: LedgerCopy; evidenceCopy: EvidenceCopy; staleTradingDays: number },
): ChecklistModel {
  const { copy, evidenceCopy, staleTradingDays } = ctx;
  if (copy.mathLines.length !== MATH_LINES) {
    throw new Error(`The math footer needs exactly ${MATH_LINES} lines, got ${copy.mathLines.length}`);
  }

  const cmp = compareByWeight(configs);
  const members = configs
    .filter((c) => c.scoring.kind !== "event")
    .map((config) => {
      const signal = board.signals.find((s) => s.id === config.id);
      if (!signal) throw new Error(`Signal ${config.id} has a config entry but is missing from the board`);
      return { config, signal };
    })
    .sort((a, b) => cmp(a.config.id, b.config.id));

  const scoredSumBp = members.filter((m) => m.signal.kind === "scored").reduce((n, m) => n + m.config.weightBp, 0);
  if (scoredSumBp !== 10000) {
    throw new Error(`Scored weights must sum to 10000 basis points (100%), got ${scoredSumBp}`);
  }

  const rows = members.map(({ config, signal }): ChecklistRow => {
    const summary = config.summary;
    if (!summary || summary.length > SUMMARY_MAX) {
      throw new Error(`Signal ${config.id} needs a summary of 1-${SUMMARY_MAX} characters`);
    }
    const unread = signal.asOf === null;
    return {
      id: config.id,
      label: config.label,
      summary,
      weightLabel: signal.kind === "context" ? copy.contextOnly : fill(copy.weight, { pct: config.weightBp / 100 }),
      valueLabel: unread ? evidenceCopy.notReadYet : signal.display,
      asOfLabel: signal.asOf ? fill(evidenceCopy.asOf, { date: formatDate(signal.asOf) }) : null,
      sourceUrl: signal.source.url,
      sourceName: signal.source.name,
      status: signal.status,
      unread,
      stale: !unread && signal.stale,
    };
  });

  return {
    rows,
    totalLabel: fill(copy.total, { pct: scoredSumBp / 100 }),
    showNeverReadNote: members.some((m) => m.signal.kind === "scored" && m.signal.asOf === null),
    mathLines: copy.mathLines.map((line) => fill(line, { days: staleTradingDays })),
  };
}
