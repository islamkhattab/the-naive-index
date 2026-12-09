/** Daily FRED signals: yield10, breakeven10, realYield and brent (data-model.md "Reading"). Pure. */
import type { Reading } from "@/lib/schema";
import { fill, fixed, lookbackAndSpark, NOT_AVAILABLE, valueOnOrBefore, type ReadingCtx } from "@/scripts/readings/format";
import type { Observation } from "@/scripts/readings/observations";

export type DailySignal = "yield10" | "breakeven10" | "realYield" | "brent";

export function dailyReading(signal: DailySignal, obs: readonly Observation[], ctx: ReadingCtx): Reading {
  const last = obs.at(-1);
  if (!last) throw new Error(`${signal}: no observations`);
  const copy = ctx.readings[signal];
  const { value20d, spark } = lookbackAndSpark(last.date, ctx, (date) => valueOnOrBefore(obs, date));
  const show = (n: number) => fill(copy.display, { value: fixed(n, copy.decimals) });
  return {
    value: last.value,
    value20d,
    display: show(last.value),
    note: fill(copy.note, { display20d: value20d === null ? NOT_AVAILABLE : show(value20d) }),
    asOf: last.date,
    spark,
  };
}
