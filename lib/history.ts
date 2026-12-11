/** History-derived board fields: delta1d, trend20d, lastFlip (research R9). Pure: the clock is passed in. */
import { nyDate, shiftTradingDays } from "@/lib/calendar";
import type { History, Latest, SignalId, Status } from "@/lib/schema";

type HistoryEntry = History[number];

/** The last board saved on a New York date, or null. */
function boardOn(history: History, date: string): HistoryEntry | null {
  const sameDay = history.filter((e) => nyDate(e.asOf) === date).sort((a, b) => a.asOf.localeCompare(b.asOf));
  return sameDay[sameDay.length - 1] ?? null;
}

function indexChange(history: History, index: number, date: string): number | null {
  const past = boardOn(history, date);
  return past === null ? null : index - past.index;
}

/** Index minus the index of the last board of the previous trading day; null when no board was saved that day (no fallback, unlike trend20d). */
export function delta1d(history: History, index: number, now: string, holidays: readonly string[]): number | null {
  return indexChange(history, index, shiftTradingDays(nyDate(now), -1, holidays));
}

/**
 * Index minus the index of the board `lookback` trading days ago. A day without a board falls back to the
 * latest board before it, at most `tolerance` trading days earlier; beyond that the trend is null (CR2).
 */
export function trend20d(
  history: History,
  index: number,
  now: string,
  holidays: readonly string[],
  lookback: number,
  tolerance: number,
): number | null {
  const target = shiftTradingDays(nyDate(now), -lookback, holidays);
  const earliest = shiftTradingDays(target, -tolerance, holidays);
  const candidates = history
    .filter((e) => {
      const day = nyDate(e.asOf);
      return day <= target && day >= earliest;
    })
    .sort((a, b) => a.asOf.localeCompare(b.asOf));
  const past = candidates[candidates.length - 1];
  return past === undefined ? null : index - past.index;
}

/**
 * The most recent status change of any scored signal (human-read included; never a context or event row), from saved boards plus today's.
 * `at` is the New York date of the board where the new status first showed. Ties go to config order.
 */
export function lastFlip(
  history: History,
  today: ReadonlyArray<{ id: SignalId; kind: string; status: Status }>,
  now: string,
): Latest["lastFlip"] {
  const boards = [...history].sort((a, b) => a.asOf.localeCompare(b.asOf));
  let best: { position: number; flip: NonNullable<Latest["lastFlip"]> } | null = null;

  for (const signal of today) {
    if (signal.kind !== "scored") continue;
    // `position` is the real index in the full board list; today's board comes last.
    const series: Array<{ status: Status; at: string; position: number }> = [];
    boards.forEach((board, position) => {
      const found = board.signals.find((s) => s.id === signal.id);
      if (found) series.push({ status: found.status, at: nyDate(board.asOf), position });
    });
    series.push({ status: signal.status, at: nyDate(now), position: boards.length });

    for (let i = series.length - 1; i > 0; i--) {
      if (series[i].status === series[i - 1].status) continue;
      const { position } = series[i];
      if (best === null || position > best.position) {
        best = {
          position,
          flip: { signalId: signal.id, from: series[i - 1].status, to: series[i].status, at: series[i].at },
        };
      }
      break;
    }
  }
  return best?.flip ?? null;
}

/** The compact entry 004 appends to history.json: scores and statuses, never values. */
export function toHistoryEntry(board: Latest): HistoryEntry {
  return {
    asOf: board.asOf,
    index: board.index,
    zone: board.zone,
    counts: board.verdict.counts,
    signals: board.signals.map((s) => ({ id: s.id, score: s.score, status: s.status })),
  };
}
