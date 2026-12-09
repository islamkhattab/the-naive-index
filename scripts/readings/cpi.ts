/** CPI: year-over-year of the monthly index, `inputs` from the last 3 prints (PRD §5, data-model.md "Reading"). Pure. */
import type { Reading } from "@/lib/schema";
import { fill, fixed, round1, type ReadingCtx } from "@/scripts/readings/format";
import type { Observation } from "@/scripts/readings/observations";

/** Prints needed for 3 YoY values: 12 months back for the first one, plus 2 more. */
const MIN_OBSERVATIONS = 15;

function monthIndex(date: string): number {
  const [y, m] = date.split("-").map(Number);
  return y * 12 + (m - 1);
}

export function cpiReading(obs: readonly Observation[], ctx: ReadingCtx): Reading {
  if (obs.length < MIN_OBSERVATIONS) throw new Error(`cpi: needs at least ${MIN_OBSERVATIONS} monthly observations, got ${obs.length}`);
  for (let i = 1; i < obs.length; i++) {
    if (monthIndex(obs[i].date) !== monthIndex(obs[i - 1].date) + 1) throw new Error("cpi: observations are not contiguous months");
  }
  const yoy = obs.slice(12).map((o, i) => round1((o.value / obs[i].value - 1) * 100)); // obs[i] is 12 months before o
  const at = (back: number) => yoy[yoy.length - 1 - back];
  const copy = ctx.readings.cpi;
  const value = at(0);
  return {
    value,
    value20d: at(1),
    inputs: { yoy: at(0), yoyPrev: at(1), yoyPrev2: at(2) },
    inputs20d: yoy.length >= 4 ? { yoy: at(1), yoyPrev: at(2), yoyPrev2: at(3) } : null,
    display: fill(copy.display, { value: fixed(value, copy.decimals) }),
    note: fill(copy.note, { nextRelease: ctx.nextRelease }),
    asOf: obs[obs.length - 1].date,
    spark: yoy.slice(-ctx.sparkLength),
  };
}
