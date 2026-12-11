/**
 * TEST-ONLY frozen snapshot of the v1 scoring (weights and bands before the 2026-12-11 v2 change).
 * The constitution's golden rule pins the Dec 8 fixture to 45 under these. Never import from app code.
 */
import type { SignalConfig } from "@/lib/schema";

type Override = Partial<Pick<SignalConfig, "weightBp" | "scoring">>;

export const V1_OVERRIDES: Record<string, Override> = {
  realYield: { weightBp: 1000 },
  yield10: {
    weightBp: 1000,
    scoring: {
      kind: "bands",
      input: "value",
      bands: [
        { score: 2, max: 4.0, maxInclusive: false },
        { score: 1, min: 4.0, minInclusive: true, max: 4.5, maxInclusive: false },
        { score: 0, min: 4.5, minInclusive: true, max: 5.0, maxInclusive: true },
        { score: -1, min: 5.0, minInclusive: false, max: 5.5, maxInclusive: true },
        { score: -2, min: 5.5, minInclusive: false },
      ],
    },
  },
  breakeven10: {
    weightBp: 1000,
    scoring: {
      kind: "bands",
      input: "value",
      bands: [
        { score: -2, max: 1.75, maxInclusive: false },
        { score: -1, min: 1.75, minInclusive: true, max: 2.0, maxInclusive: false },
        { score: 1, min: 2.0, minInclusive: true, max: 2.1, maxInclusive: false },
        { score: 2, min: 2.1, minInclusive: true, max: 2.25, maxInclusive: true },
        { score: 1, min: 2.25, minInclusive: false, max: 2.3, maxInclusive: true },
        { score: 0, min: 2.3, minInclusive: false, max: 2.6, maxInclusive: true },
        { score: -1, min: 2.6, minInclusive: false, max: 2.8, maxInclusive: true },
        { score: -2, min: 2.8, minInclusive: false },
      ],
    },
  },
  brent: {
    weightBp: 1000,
    scoring: {
      kind: "bands",
      input: "value",
      bands: [
        { score: 2, max: 75, maxInclusive: false },
        { score: 1, min: 75, minInclusive: true, max: 90, maxInclusive: false },
        { score: 0, min: 90, minInclusive: true, max: 105, maxInclusive: true },
        { score: -1, min: 105, minInclusive: false, max: 120, maxInclusive: true },
        { score: -2, min: 120, minInclusive: false },
      ],
    },
  },
  hySpread: { weightBp: 500 },
};

/** Apply the v1 weights and bands on top of a signal list. */
export function withV1Scoring(list: readonly SignalConfig[]): SignalConfig[] {
  return list.map((s) => ({ ...s, ...(V1_OVERRIDES[s.id] ?? {}) }) as SignalConfig);
}
