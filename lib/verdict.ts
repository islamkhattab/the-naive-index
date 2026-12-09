/** Next-quarter verdict, first match wins (PRD §6). Owned by 001. Pure; thresholds and copy come from config. */
import { formatDateList, nyDate } from "@/lib/calendar";
import type { Counts, ScoringConfig, Status } from "@/lib/schema";
import type { CalendarEvent } from "@/lib/status";

export function countStatuses(statuses: readonly Status[]): Counts {
  const counts: Counts = { bullish: 0, improving: 0, pending: 0, bearish: 0, neutral: 0 };
  for (const s of statuses) counts[s] += 1;
  return counts;
}

/** Euphoria, Bull confirmed, Leaning bull, Leaning bull-moderate, Bear in charge, Mixed: the first that applies. */
export function verdictFor(
  args: { index: number; counts: Counts; trend20d: number | null },
  cfg: ScoringConfig["verdict"],
): string {
  const { index, counts, trend20d } = args;
  const { thresholds: t, labels } = cfg;
  if (index >= t.euphoriaIndex) return labels.euphoria;
  if (counts.bullish >= t.confirmBullish && trend20d !== null && trend20d > 0) return labels.confirmed;
  if (counts.bullish >= t.leanBullish) return labels.leaning;
  if (counts.bullish + counts.improving >= counts.bearish + t.moderateMargin) return labels.moderate;
  if (counts.bearish >= t.bearBearish || index < t.bearIndex) return labels.bear;
  return labels.mixed;
}

/**
 * "Confirms at 3–4 bullish; Dec 9 and 10 can flip two."
 * `windowEvents` are the in-window events that make a counted signal Pending; `pendingCount` is how many.
 */
export function reasonFor(
  args: { windowEvents: readonly CalendarEvent[]; pendingCount: number },
  cfg: ScoringConfig,
): string {
  const { thresholds } = cfg.verdict;
  const fill = (template: string, extra: Record<string, string> = {}) =>
    Object.entries({
      lean: String(thresholds.leanBullish),
      confirm: String(thresholds.confirmBullish),
      hours: String(cfg.eventWindowHours),
      ...extra,
    }).reduce(
      (text, [key, value]) => text.replaceAll(`{${key}}`, value),
      template,
    );
  if (args.windowEvents.length === 0 || args.pendingCount === 0) return fill(cfg.verdict.reason.noEvents);
  const dates = [...new Set(args.windowEvents.map((e) => e.at).sort().map(nyDate))];
  return fill(cfg.verdict.reason.withEvents, {
    dates: formatDateList(dates),
    n: cfg.numberWords[args.pendingCount] ?? String(args.pendingCount),
  });
}
