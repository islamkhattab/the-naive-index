/** Fed path: hikes priced = (DGS2 - DFEDTARU) / 0.25 (PRD §5, data-model.md "Reading"). Pure. */
import type { Reading } from "@/lib/schema";
import { fill, fixed, lookbackAndSpark, round1, valueOnOrBefore, type ReadingCtx } from "@/scripts/readings/format";
import type { Observation } from "@/scripts/readings/observations";

/** One standard Fed move in percentage points (PRD §5 definition, not a tuning knob). */
const HIKE_SIZE = 0.25;

/**
 * The first label whose `max` covers `hikes` (inclusive unless `maxInclusive` is false); the last label has
 * no max. config/pipeline.ts checks that every edge is a fedPath band edge, so a label never disagrees with the score.
 */
export function labelFor(hikes: number, labels: ReadonlyArray<{ max?: number; maxInclusive?: boolean; label: string }>): string {
  const found = labels.find((l) => l.max === undefined || (l.maxInclusive === false ? hikes < l.max : hikes <= l.max));
  if (!found) throw new Error("fedPath labels need a last entry without a max");
  return found.label;
}

export function fedPathReading(dgs2: readonly Observation[], target: readonly Observation[], ctx: ReadingCtx): Reading {
  const last = dgs2.at(-1);
  if (!last) throw new Error("fedPath: no DGS2 observations");
  const copy = ctx.readings.fedPath;
  const hikesOn = (date: string): number | null => {
    const rate = valueOnOrBefore(dgs2, date);
    const policy = valueOnOrBefore(target, date);
    return rate === null || policy === null ? null : round1((rate - policy) / HIKE_SIZE);
  };
  const value = hikesOn(last.date);
  if (value === null) throw new Error("fedPath: no DFEDTARU on or before the DGS2 date");
  const { value20d, spark } = lookbackAndSpark(last.date, ctx, hikesOn);
  const show = (n: number) => fill(labelFor(n, copy.labels), { value: fixed(n, copy.decimals) });
  return {
    value,
    value20d,
    display: show(value),
    note: fill(copy.note, { display20d: show(value20d) }),
    asOf: last.date,
    spark,
  };
}
