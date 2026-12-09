/**
 * Shared helpers for turning raw observations into engine readings (spec 004 data-model.md "Reading").
 * Pure: no I/O, no clock. Copy templates come from config/pipeline.ts.
 */
import { shiftTradingDays } from "@/lib/calendar";
import type { PipelineConfig } from "@/scripts/readings/pipeline-config";
import type { Observation } from "@/scripts/readings/observations";

export type ReadingCtx = {
  /** `config/holidays.json` closed days. */
  closed: readonly string[];
  /** `scoring.lookbackTradingDays` (20). */
  lookbackTradingDays: number;
  /** `scoring.sparkLength` (5). */
  sparkLength: number;
  readings: PipelineConfig["readings"];
  /** The next CPI or jobs release, already formatted for a note (e.g. "Dec 10, 8:30am"). */
  nextRelease: string;
};

const MINUS = "−";

/** `toFixed` with a true minus sign, and no "-0.00". */
export function fixed(n: number, decimals: number): string {
  const s = n.toFixed(decimals);
  if (Number(s) === 0) return s.replace("-", "");
  return s.startsWith("-") ? MINUS + s.slice(1) : s;
}

/** "+142" or "−30" (a true minus). Zero is "+0". */
export function signed(n: number, decimals: number): string {
  const s = fixed(n, decimals);
  return s.startsWith(MINUS) ? s : `+${s}`;
}

/** Replaces `{token}` placeholders. A function replacer keeps "$" in values literal. */
export function fill(template: string, tokens: Record<string, string>): string {
  return template.replace(/\{([^}]*)\}/g, (whole, name: string) => tokens[name] ?? whole);
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** The latest observation dated on or before `date`, or null. `obs` is ascending. */
export function valueOnOrBefore(obs: readonly Observation[], date: string): number | null {
  for (let i = obs.length - 1; i >= 0; i--) if (obs[i].date <= date) return obs[i].value;
  return null;
}

/** Trading-day offsets of the spark points: 0 is `asOf`, then evenly back to `-lookback` (-20, -15, -10, -5, 0). */
export function sparkOffsets(lookback: number, length: number): number[] {
  if (length <= 1) return [0];
  return Array.from({ length }, (_, i) => -Math.round((lookback * (length - 1 - i)) / (length - 1)));
}

/**
 * Evaluates `valueAt(date)` at the 20-day date and at each spark date. `valueAt` returns null when it has
 * no value on or before the date. A series shorter than the lookback throws: a truncated response is a
 * failed source (cache fallback, reported failed), never a reading with a missing 20-day value or a short spark.
 */
export function lookbackAndSpark(
  asOf: string,
  ctx: ReadingCtx,
  valueAt: (date: string) => number | null,
): { value20d: number; spark: number[] } {
  const at = (n: number) => valueAt(n === 0 ? asOf : shiftTradingDays(asOf, n, ctx.closed));
  const spark = sparkOffsets(ctx.lookbackTradingDays, ctx.sparkLength)
    .map(at)
    .filter((v): v is number => v !== null);
  const value20d = at(-ctx.lookbackTradingDays);
  if (value20d === null || spark.length < ctx.sparkLength) {
    throw new Error(`series is shorter than the ${ctx.lookbackTradingDays}-trading-day lookback before ${asOf}`);
  }
  return { value20d, spark };
}
