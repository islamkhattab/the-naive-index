/**
 * The refresh schedule (spec 004 data-model.md "Slot"): five America/New_York wall-clock slots on
 * trading days. Pure: the clock is a parameter. Uses Intl, no timezone library (research R1, R3).
 * Slot instants are ISO strings like `2026-12-09T14:30:00Z`.
 */
import { isTradingDay, nyDate } from "@/lib/calendar";

export type ScheduleConfig = { slotsET: readonly string[]; windowMinutes: number };
export type GateResult = { run: true; slot: string } | { run: false; reason: string };

const DAY_MS = 86_400_000;
const MIN_MS = 60_000;
/** How far back or forward to look for a slot (covers any realistic holiday run). */
const SCAN_DAYS = 14;

const NY_WALL = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function wall(ms: number): string {
  const p = Object.fromEntries(NY_WALL.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

function iso(ms: number): string {
  return new Date(ms).toISOString().replace(".000Z", "Z");
}

function addCalendarDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) + n * DAY_MS).toISOString().slice(0, 10);
}

/** Converts a New York wall time (`date` is `YYYY-MM-DD`, `time` is `HH:MM`) to a UTC instant, DST-aware. */
export function etToUtc(date: string, time: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const wanted = `${date} ${time}`;
  for (const offsetHours of [4, 5]) {
    const ms = Date.UTC(y, m - 1, d, hh + offsetHours, mm);
    if (wall(ms) === wanted) return iso(ms);
  }
  throw new Error(`${wanted} does not exist in America/New_York`);
}

/** The UTC instants of the configured ET slots on `date`; none on a weekend or market holiday. */
export function slotsOn(date: string, cfg: ScheduleConfig, closed: readonly string[]): string[] {
  if (!isTradingDay(date, closed)) return [];
  return cfg.slotsET.map((t) => etToUtc(date, t));
}

/** The latest slot at or before `now`, looking back across weekends and holidays. Null if none within the scan. */
export function slotOf(now: string, cfg: ScheduleConfig, closed: readonly string[]): string | null {
  const today = nyDate(now);
  for (let back = 0; back <= SCAN_DAYS; back++) {
    const slots = slotsOn(addCalendarDays(today, -back), cfg, closed).filter((s) => Date.parse(s) <= Date.parse(now));
    if (slots.length > 0) return slots[slots.length - 1];
  }
  return null;
}

/** The first slot strictly after `now`. */
export function nextSlot(now: string, cfg: ScheduleConfig, closed: readonly string[]): string {
  const today = nyDate(now);
  for (let ahead = 0; ahead <= SCAN_DAYS; ahead++) {
    const found = slotsOn(addCalendarDays(today, ahead), cfg, closed).find((s) => Date.parse(s) > Date.parse(now));
    if (found) return found;
  }
  throw new Error(`no slot within ${SCAN_DAYS} days after ${now}; check config/holidays.json`);
}

/**
 * Serve the latest slot when `slot <= now <= slot + windowMinutes` and it is newer than `lastSlot`.
 * The window is the spec's ±45 narrowed to its past half: a run never writes a future `asOf` (plan D1).
 */
export function shouldRun(now: string, lastSlot: string | null, cfg: ScheduleConfig, closed: readonly string[]): GateResult {
  const slot = slotOf(now, cfg, closed);
  if (slot === null) return { run: false, reason: "no slot found" };
  if (Date.parse(now) - Date.parse(slot) > cfg.windowMinutes * MIN_MS) {
    return { run: false, reason: `${slot} is more than ${cfg.windowMinutes} minutes ago` };
  }
  if (lastSlot !== null && Date.parse(lastSlot) >= Date.parse(slot)) {
    return { run: false, reason: `slot ${slot} is already served` };
  }
  return { run: true, slot };
}
