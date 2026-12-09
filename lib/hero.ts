/**
 * Pure display helpers for the corkboard hero (spec 002). No I/O and no clock: the board's `asOf`
 * and the caller's `now` are parameters. Copy templates come from config/site.ts.
 */
import type { BoardEvent, ZoneConfig, ZoneId } from "@/lib/schema";

const NY = "America/New_York";

export function needleAngle(index: number): number {
  return Math.min(100, Math.max(0, index)) * 1.8;
}

export function zoneById(id: ZoneId, zones: readonly ZoneConfig[]): ZoneConfig {
  const zone = zones.find((z) => z.id === id);
  if (!zone) throw new Error(`Unknown zone id "${id}"`);
  return zone;
}

export function zoneForIndex(index: number, zones: readonly ZoneConfig[]): ZoneConfig {
  const zone = zones.find((z) => index >= z.min && index <= z.max);
  if (!zone) throw new Error(`No zone covers index ${index}`);
  return zone;
}

export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => {
    if (!(key in vars)) throw new Error(`Missing template value "${key}" in "${template}"`);
    return String(vars[key]);
  });
}

export function quarterLabel(quarter: string): string {
  const m = /^(\d{4})Q([1-4])$/.exec(quarter);
  if (!m) throw new Error(`Bad quarter "${quarter}"`);
  return `Q${m[2]} ${m[1]}`;
}

export type EtStyle = "chip" | "event-date" | "event-datetime" | "short-date";

function etParts(iso: string): Record<string, string> {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: NY,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(new Date(iso));
  return Object.fromEntries(parts.map((p) => [p.type, p.value]));
}

/** Format an instant in New York time (research R3). */
export function formatEt(iso: string, style: EtStyle): string {
  const p = etParts(iso);
  const time12 = `${p.hour}:${p.minute} ${p.dayPeriod}`;
  switch (style) {
    case "chip":
      return time12;
    case "event-date":
      return `${p.month} ${p.day}`;
    case "event-datetime":
      return `${p.month} ${p.day}, ${p.hour}:${p.minute}${p.dayPeriod.toLowerCase()}`;
    case "short-date":
      return `${p.month} ${p.day}`.toUpperCase();
  }
}

type ChipCopy = { chip: { updated: string; next: string; soon: string; sep: string } };

export function chipText(asOf: string, nextRefresh: string, now: Date, copy: ChipCopy): string {
  const updated = fill(copy.chip.updated, { time: formatEt(asOf, "chip") });
  const next =
    now.getTime() > Date.parse(nextRefresh)
      ? copy.chip.soon
      : fill(copy.chip.next, { time: formatEt(nextRefresh, "chip") });
  return `${updated}${copy.chip.sep}${next}`;
}

export function verdictHeading(quarter: string, asOf: string, copy: { verdict: { heading: string } }): string {
  return fill(copy.verdict.heading, { quarter: quarterLabel(quarter), date: formatEt(asOf, "short-date") });
}

export function nextEvent(events: readonly BoardEvent[], asOf: string): BoardEvent | null {
  const t = Date.parse(asOf);
  const ahead = events.filter((e) => Date.parse(e.at) >= t).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  return ahead[0] ?? null;
}

/** Tier-1 events the window predicate accepts, in time order. The predicate is s1's isWithinEventWindow, wrapped. */
export function tapeEvents(
  events: readonly BoardEvent[],
  asOf: string,
  isWithin: (at: string, now: string) => boolean,
): BoardEvent[] {
  return events
    .filter((e) => e.tier === 1 && isWithin(e.at, asOf))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

type EventTimeCopy = { eventTime: Readonly<Record<BoardEvent["id"], "date" | "datetime">> };

function eventWhen(e: BoardEvent, copy: EventTimeCopy): string {
  return formatEt(e.at, copy.eventTime[e.id] === "date" ? "event-date" : "event-datetime");
}

export function tapeText(
  events: readonly BoardEvent[],
  copy: EventTimeCopy & { caution: { suffix: string; sep: string } },
): string | null {
  if (events.length === 0) return null;
  return [...events.map((e) => `${e.name} ${eventWhen(e, copy)}`), copy.caution.suffix].join(copy.caution.sep);
}

export function playbookLine(
  zone: ZoneConfig,
  next: BoardEvent | null,
  copy: EventTimeCopy & { gauge: { nextEvent: string } },
): string {
  if (!next) return zone.playbook;
  return `${zone.playbook} ${fill(copy.gauge.nextEvent, { name: next.name, when: eventWhen(next, copy) })}`;
}
