/** Per-signal status, first match wins (PRD §6). Owned by 001. Pure: the clock is passed in. */
import { isWithinEventWindow } from "@/lib/calendar";
import { distanceToBull } from "@/lib/score";
import type { EventId, SignalConfig, Status } from "@/lib/schema";

export type CalendarEvent = { id: EventId; at: string; tier: 1 | 2 };

/** Tier 1 events this signal depends on that fall inside the window (0 ≤ at − now ≤ hours). */
export function pendingEvents(
  affectedBy: readonly EventId[],
  events: readonly CalendarEvent[],
  now: string,
  hours: number,
): CalendarEvent[] {
  return events.filter((e) => e.tier === 1 && affectedBy.includes(e.id) && isWithinEventWindow(e.at, now, hours));
}

const EPSILON = 1e-9;

/**
 * Whether the signal is getting better (research R4). `statusFor` only uses it at score 0.
 * Scored: the score rose over 20 days, or the value moved toward the bull region by ≥ minMove.
 * Context: only the move toward the target range counts (a context score is fixed at 0).
 * Human-read: the score is ≤ 0 and the owner's trend is "toward".
 * Event: never improving.
 */
export function isImproving(args: {
  config: SignalConfig;
  score: number;
  score20d: number | null;
  value: number | null;
  value20d: number | null;
  trend?: "toward" | "flat" | "away";
}): boolean {
  const { config, score, score20d, value, value20d, trend } = args;
  const kind = config.scoring.kind;
  if (kind === "human") return score <= 0 && trend === "toward";
  if (kind === "event") return false;
  if (kind !== "context" && score20d !== null && score > score20d) return true;
  if (value === null || value20d === null || config.improvingMinMove === null) return false;
  const before = distanceToBull(config, value20d);
  const after = distanceToBull(config, value);
  return after < before && before - after >= config.improvingMinMove - EPSILON;
}

/** Pending, Bullish, Bearish, Improving, Neutral: the first that applies. */
export function statusFor(args: { score: number | null; pending: boolean; improving: boolean }): Status {
  if (args.pending) return "pending";
  if (args.score !== null && args.score >= 1) return "bullish";
  if (args.score !== null && args.score <= -1) return "bearish";
  if (args.score === 0 && args.improving) return "improving";
  return "neutral";
}
