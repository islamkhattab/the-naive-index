/**
 * Human-read signals from a manual dispatch (spec 004 data-model.md "HumanInput", research R7).
 * The values arrive as env strings (never interpolated into a shell script) and are validated by the
 * hub's `HumanReading` schema: https link, 3 to 120 character note, no copied figures for hySpread.
 */
import { HumanReading, HumanReadings } from "@/lib/schema";

/** `null` when no signal was chosen; otherwise a validated reading with `readAt = now`. Throws a ZodError on bad input. */
export function toHumanReading(env: Readonly<Record<string, string | undefined>>, now: string): HumanReading | null {
  const signal = env.HUMAN_SIGNAL;
  if (signal === undefined || signal === "" || signal === "none") return null;
  return HumanReading.parse({
    signal,
    score: env.HUMAN_SCORE === undefined || env.HUMAN_SCORE === "" ? Number.NaN : Number(env.HUMAN_SCORE),
    trend: env.HUMAN_TREND,
    note: env.HUMAN_NOTE,
    link: env.HUMAN_LINK,
    readAt: now,
  });
}

/** Replaces the one slot of the new reading; the other slots are unchanged. */
export function mergeHuman(human: HumanReadings, reading: HumanReading | null): HumanReadings {
  if (reading === null) return human;
  return HumanReadings.parse({ ...human, [reading.signal]: reading });
}
