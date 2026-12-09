/**
 * The featured signal for the share cards (spec 005, research R7). Pure: no I/O, no clock.
 * Order: the lastFlip signal if it has been read, else the largest |score| (ties: heavier weight, then config order).
 * Never-read signals (score null) and event tiles are never featured.
 */
import type { BoardSignal, Latest, SignalConfig } from "@/lib/schema";

export function pickFeaturedSignal(
  board: Latest,
  configs: readonly SignalConfig[],
): BoardSignal | null {
  const flipId = board.lastFlip?.signalId;
  if (flipId) {
    const flipped = board.signals.find((s) => s.id === flipId);
    if (flipped && flipped.kind !== "event" && flipped.score !== null) return flipped;
  }
  const order = (id: string) => configs.findIndex((c) => c.id === id);
  const weight = (id: string) => configs.find((c) => c.id === id)?.weightBp ?? 0;
  const candidates = board.signals.filter((s) => s.kind === "scored" && s.score !== null);
  const ranked = [...candidates].sort(
    (a, b) =>
      Math.abs(b.score!) - Math.abs(a.score!) || weight(b.id) - weight(a.id) || order(a.id) - order(b.id),
  );
  return ranked[0] ?? null;
}
