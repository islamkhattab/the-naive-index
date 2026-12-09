/** Jobs: the 3-month average of month-over-month payroll changes, thousands (PRD §5, data-model.md "Reading"). Pure. */
import type { Reading } from "@/lib/schema";
import { fill, signed, type ReadingCtx } from "@/scripts/readings/format";
import type { Observation } from "@/scripts/readings/observations";

/** Four levels give three changes, which is one average. */
const MIN_OBSERVATIONS = 4;
const WINDOW = 3;

export function jobsReading(obs: readonly Observation[], ctx: ReadingCtx): Reading {
  if (obs.length < MIN_OBSERVATIONS) throw new Error(`jobs: needs at least ${MIN_OBSERVATIONS} monthly observations, got ${obs.length}`);
  const changes = obs.slice(1).map((o, i) => o.value - obs[i].value);
  const averages = changes.slice(WINDOW - 1).map((_, i) => {
    const window = changes.slice(i, i + WINDOW);
    return Math.round(window.reduce((a, b) => a + b, 0) / WINDOW);
  });
  const copy = ctx.readings.jobs;
  const value = averages[averages.length - 1];
  return {
    value,
    value20d: averages.length >= 2 ? averages[averages.length - 2] : null,
    display: fill(copy.display, { signed: signed(value, copy.decimals) }),
    note: fill(copy.note, { nextRelease: ctx.nextRelease }),
    asOf: obs[obs.length - 1].date,
    spark: averages.slice(-ctx.sparkLength),
  };
}
