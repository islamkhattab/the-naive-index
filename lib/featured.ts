/**
 * The featured signal for the share cards (spec 005, research R7). Pure: no I/O, no clock.
 * Order: the lastFlip signal if it has been read, else the largest |score| (ties: heavier weight, then config order).
 * Never-read signals (score null), event tiles and signals without a config are never featured.
 */
import type { BoardSignal, Latest, SignalConfig } from "@/lib/schema";

export const NO_FEATURED_MESSAGE = "No featured signal: every scored signal is unread";

export type Featured = { signal: BoardSignal & { score: number }; config: SignalConfig };

export function pickFeaturedSignal(board: Latest, configs: readonly SignalConfig[]): Featured | null {
  const pick = (s: BoardSignal | undefined): Featured | null => {
    if (!s || s.kind === "event" || s.score === null) return null;
    const config = configs.find((c) => c.id === s.id);
    return config ? { signal: { ...s, score: s.score }, config } : null;
  };
  const flipId = board.lastFlip?.signalId;
  if (flipId) {
    const flipped = pick(board.signals.find((s) => s.id === flipId));
    if (flipped) return flipped;
  }
  const order = (id: string) => configs.findIndex((c) => c.id === id);
  const candidates = board.signals.flatMap((s) => (s.kind === "scored" ? [pick(s)] : [])).filter((f): f is Featured => f !== null);
  candidates.sort(
    (a, b) =>
      Math.abs(b.signal.score) - Math.abs(a.signal.score) ||
      b.config.weightBp - a.config.weightBp ||
      order(a.signal.id) - order(b.signal.id),
  );
  return candidates[0] ?? null;
}
