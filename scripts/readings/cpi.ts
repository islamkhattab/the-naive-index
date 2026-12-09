/** CPI: year-over-year of the monthly index, `inputs` from the last 3 prints (PRD §5, data-model.md "Reading"). Pure. */
import type { Reading } from "@/lib/schema";
import { fill, fixed, round1, type ReadingCtx } from "@/scripts/readings/format";
import type { Observation } from "@/scripts/readings/observations";

/** YoY values the scoring rule reads: the latest and the two prints before it. */
const MIN_YOY = 3;

/** "YYYY-MM" of the month `back` months before `month` ("YYYY-MM"). */
function monthsBefore(month: string, back: number): string {
  const [y, m] = month.split("-").map(Number);
  const i = y * 12 + (m - 1) - back;
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`;
}

/**
 * Observations are keyed by month, and YoY exists only for a month whose print and year-ago print both
 * exist. A month FRED carries as "." (BLS never published Oct 2025) simply has no YoY, and neither has
 * the month a year later; the reading needs only the latest computable YoY values, so an old gap is
 * harmless. Prints are the published YoY values in order, so a skipped month makes its neighbours
 * consecutive prints.
 */
export function cpiReading(obs: readonly Observation[], ctx: ReadingCtx): Reading {
  const byMonth = new Map(obs.map((o) => [o.date.slice(0, 7), o]));
  const yoyPoints = [...byMonth.keys()]
    .sort()
    .flatMap((month) => {
      const base = byMonth.get(monthsBefore(month, 12));
      const o = byMonth.get(month) as Observation;
      return base ? [{ date: o.date, yoy: round1((o.value / base.value - 1) * 100) }] : [];
    });
  if (yoyPoints.length < MIN_YOY) {
    throw new Error(`cpi: needs ${MIN_YOY} year-over-year values (each with its year-ago print), got ${yoyPoints.length}`);
  }
  const yoy = yoyPoints.map((p) => p.yoy);
  const at = (back: number) => yoy[yoy.length - 1 - back];
  const copy = ctx.readings.cpi;
  const value = at(0);
  return {
    value,
    value20d: at(1),
    inputs: { yoy: at(0), yoyPrev: at(1), yoyPrev2: at(2) },
    inputs20d: yoy.length > MIN_YOY ? { yoy: at(1), yoyPrev: at(2), yoyPrev2: at(3) } : null,
    display: fill(copy.display, { value: fixed(value, copy.decimals) }),
    note: fill(copy.note, { nextRelease: ctx.nextRelease }),
    asOf: yoyPoints[yoyPoints.length - 1].date,
    spark: yoy.slice(-ctx.sparkLength),
  };
}
