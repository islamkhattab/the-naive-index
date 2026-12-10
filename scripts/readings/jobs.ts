/** Jobs: the 3-month average of month-over-month payroll changes, thousands (PRD §5, data-model.md "Reading"). Pure. */
import type { Reading } from "@/lib/schema";
import { fill, signed, type ReadingCtx } from "@/scripts/readings/format";
import type { Observation } from "@/scripts/readings/observations";

/** Four contiguous levels give three changes, which is one average. */
const MIN_OBSERVATIONS = 4;
const WINDOW = 3;

function monthIndex(date: string): number {
  const [y, m] = date.split("-").map(Number);
  return y * 12 + (m - 1);
}

/**
 * Only the trailing run of contiguous months is used, so a change is always between adjacent months and
 * every average covers a full 3-month window. A missing month inside the latest window throws, so the
 * caller falls back to the cached reading rather than averaging across a gap.
 */
export function jobsReading(obs: readonly Observation[], ctx: ReadingCtx): Reading {
  if (obs.length < MIN_OBSERVATIONS) throw new Error(`jobs: needs at least ${MIN_OBSERVATIONS} monthly observations, got ${obs.length}`);
  let start = obs.length - 1;
  while (start > 0 && monthIndex(obs[start].date) === monthIndex(obs[start - 1].date) + 1) start--;
  const run = obs.slice(start);
  if (run.length < MIN_OBSERVATIONS) {
    throw new Error(`jobs: missing month before ${run[0].date}; the latest ${WINDOW}-month window needs ${MIN_OBSERVATIONS} contiguous months`);
  }
  const changes = run.slice(1).map((o, i) => o.value - run[i].value);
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
    asOf: run[run.length - 1].date,
    spark: averages.slice(-ctx.sparkLength),
  };
}
