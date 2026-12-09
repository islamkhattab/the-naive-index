/**
 * Trading days, staleness, the event window and date copy (001). Pure: no I/O, the clock is passed in.
 * Board dates are `YYYY-MM-DD` in America/New_York; instants are ISO strings.
 * Intl with an IANA zone needs no timezone library (research R5):
 * https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/DateTimeFormat#timezone
 */

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

const NY_DATE = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const NY_PARTS = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour: "numeric",
  minute: "2-digit",
  hourCycle: "h23",
});

function utcDay(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function dayToDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function toIso(ms: number): string {
  return new Date(ms).toISOString().replace(".000Z", "Z");
}

/** The New York calendar date of an instant. */
export function nyDate(at: string): string {
  return NY_DATE.format(new Date(at));
}

export function isTradingDay(date: string, holidays: readonly string[]): boolean {
  const weekday = new Date(utcDay(date)).getUTCDay();
  return weekday !== 0 && weekday !== 6 && !holidays.includes(date);
}

/** Whole calendar days from `from` to `to` (both `YYYY-MM-DD`); negative when `to` is earlier. */
export function calendarDaysBetween(from: string, to: string): number {
  return Math.round((utcDay(to) - utcDay(from)) / DAY_MS);
}

/** Trading days in the half-open range (from, to]. */
export function tradingDaysBetween(from: string, to: string, holidays: readonly string[]): number {
  let count = 0;
  for (let ms = utcDay(from) + DAY_MS; ms <= utcDay(to); ms += DAY_MS) {
    if (isTradingDay(dayToDate(ms), holidays)) count += 1;
  }
  return count;
}

/** Moves `n` trading days (negative goes back) from `date`. */
export function shiftTradingDays(date: string, n: number, holidays: readonly string[]): string {
  const step = n < 0 ? -DAY_MS : DAY_MS;
  let ms = utcDay(date);
  for (let left = Math.abs(n); left > 0; ) {
    ms += step;
    if (isTradingDay(dayToDate(ms), holidays)) left -= 1;
  }
  return dayToDate(ms);
}

/** 0 ≤ eventAt − now ≤ hours. */
export function isWithinEventWindow(eventAt: string, now: string, hours: number): boolean {
  const delta = Date.parse(eventAt) - Date.parse(now);
  return delta >= 0 && delta <= hours * HOUR_MS;
}

export function addDays(at: string, days: number): string {
  return toIso(Date.parse(at) + days * DAY_MS);
}

/** The calendar quarter after the board's New York date, e.g. "2027Q1". */
export function nextQuarter(now: string): string {
  const [y, m] = nyDate(now).split("-").map(Number);
  const q = Math.floor((m - 1) / 3) + 1;
  return q === 4 ? `${y + 1}Q1` : `${y}Q${q + 1}`;
}

function shortMonthDay(at: string): { month: string; day: number } {
  const [, m, d] = nyDate(at).split("-").map(Number);
  return { month: MONTHS[m - 1].slice(0, 3), day: d };
}

/** "Dec 9" or "Dec 10, 8:30am", in New York time. */
export function formatEventDate(at: string, showTime: boolean): string {
  const { month, day } = shortMonthDay(at);
  const base = `${month} ${day}`;
  if (!showTime) return base;
  const parts = NY_PARTS.formatToParts(new Date(at));
  const hour24 = Number(parts.find((p) => p.type === "hour")?.value);
  if (Number.isNaN(hour24)) throw new Error(`cannot format the time of ${at}: no hour part`);
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
  const suffix = hour24 < 12 ? "am" : "pm";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${base}, ${hour12}:${minute}${suffix}`;
}

/** "Dec 9 and 10", "Dec 9, 10 and 11", "Dec 31 and Jan 2". Input: `YYYY-MM-DD`, in order. */
export function formatDateList(dates: readonly string[]): string {
  const items = dates.map((date, i) => {
    const [, m, d] = date.split("-").map(Number);
    const sameMonth = i > 0 && Number(dates[i - 1].split("-")[1]) === m;
    return sameMonth ? String(d) : `${MONTHS[m - 1].slice(0, 3)} ${d}`;
  });
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** Daily series: stale when more than `maxDays` US trading days passed since `asOf` (research R8). */
export function isStaleDaily(asOf: string, now: string, holidays: readonly string[], maxDays: number): boolean {
  return tradingDaysBetween(asOf, nyDate(now), holidays) > maxDays;
}

function monthIndex(date: string): number {
  const [y, m] = date.split("-").map(Number);
  return y * 12 + (m - 1);
}

/**
 * Monthly series: take the latest release that is already more than `maxDays` trading days old; the
 * observation month it reports is the month before its release. Stale when `asOf`'s month is before that
 * observation month (month-granular: the day of `asOf` does not matter),
 * and stale when no release is due yet (nothing to prove the reading is current).
 */
export function isStaleMonthly(
  asOf: string,
  releases: readonly string[],
  now: string,
  holidays: readonly string[],
  maxDays: number,
): boolean {
  const today = nyDate(now);
  const due = releases
    .filter((r) => Date.parse(r) <= Date.parse(now) && tradingDaysBetween(nyDate(r), today, holidays) > maxDays)
    .sort();
  const latest = due[due.length - 1];
  if (latest === undefined) return true; // no release data to judge freshness by: never report fresh (SF2)
  return monthIndex(asOf) < monthIndex(nyDate(latest)) - 1;
}

/** Human-read: stale from `readAt` + `ttlDays` on. */
export function isStaleHuman(readAt: string, now: string, ttlDays: number): boolean {
  return Date.parse(now) >= Date.parse(addDays(readAt, ttlDays));
}

/** The English month name of `date` shifted by `offsetMonths`. */
export function monthName(date: string, offsetMonths: number): string {
  const [y, m] = date.split("-").map(Number);
  const index = (((y * 12 + (m - 1) + offsetMonths) % 12) + 12) % 12;
  return MONTHS[index];
}
