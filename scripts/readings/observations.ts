/**
 * Parsing and validating FRED response bodies (spec 004 data-model.md "RawSeries").
 * Pure. An error message never includes a raw value, so a nonsense value cannot reach the output (US2-AS2).
 */
import { z } from "zod";

export type Observation = { date: string; value: number };
export type ParsedSeries = { status: "ok"; observations: Observation[] } | { status: "failed"; error: string };
export type ParsedDates = { status: "ok"; dates: string[] } | { status: "failed"; error: string };

const ObservationsBody = z.object({
  observations: z.array(z.object({ date: z.iso.date(), value: z.string() })),
});
const ReleaseDatesBody = z.object({ release_dates: z.array(z.object({ date: z.iso.date() })) });

const failed = (error: string): { status: "failed"; error: string } => ({ status: "failed", error });

/** `"."` is FRED's missing value and is skipped. Any out-of-range or non-numeric value fails the whole series. */
export function parseObservations(body: unknown, range: readonly [number, number]): ParsedSeries {
  const parsed = ObservationsBody.safeParse(body);
  if (!parsed.success) return failed("response does not match the FRED observations shape");
  const out: Observation[] = [];
  for (const { date, value } of parsed.data.observations) {
    if (value === ".") continue;
    const n = Number(value);
    if (value.trim() === "" || !Number.isFinite(n)) return failed(`non-numeric value on ${date}`);
    if (n < range[0] || n > range[1]) return failed(`value on ${date} is outside the plausible range`);
    out.push({ date, value: n });
  }
  if (out.length === 0) return failed("no valid observations");
  out.sort((a, b) => a.date.localeCompare(b.date));
  return { status: "ok", observations: out };
}

/** FRED release dates, ascending and unique. */
export function parseReleaseDates(body: unknown): ParsedDates {
  const parsed = ReleaseDatesBody.safeParse(body);
  if (!parsed.success) return failed("response does not match the FRED release dates shape");
  const dates = [...new Set(parsed.data.release_dates.map((d) => d.date))].sort();
  if (dates.length === 0) return failed("no release dates");
  return { status: "ok", dates };
}
