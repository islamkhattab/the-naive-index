/**
 * buildBoard: readings, human readings, history, config and a clock in; the PRD §7 board out (001).
 * Pure: no I/O, no clock. Config is passed in, never imported. Key order follows the `Latest` schema so
 * `JSON.stringify` is stable (SC-005).
 */
import {
  addDays,
  formatEventDate,
  isStaleDaily,
  isStaleHuman,
  isStaleMonthly,
  isWithinEventWindow,
  monthName,
  nextQuarter,
  nyDate,
} from "@/lib/calendar";
import { delta1d, lastFlip, trend20d } from "@/lib/history";
import { indexFromScores, scoreSignal, zoneFor } from "@/lib/score";
import type {
  BoardEvent,
  BoardInput,
  BoardSignal,
  EventId,
  EventsConfig,
  History,
  HolidaysConfig,
  Latest,
  Override,
  OverridesConfig,
  Reading,
  ScoringConfig,
  SignalConfig,
  ZoneConfig,
} from "@/lib/schema";
import { isImproving, pendingEvents, statusFor, type CalendarEvent } from "@/lib/status";
import { countStatuses, reasonFor, verdictFor } from "@/lib/verdict";

export type EngineConfig = {
  signals: readonly SignalConfig[];
  zones: readonly ZoneConfig[];
  holidays: HolidaysConfig;
  events: EventsConfig;
  overrides: OverridesConfig;
  scoring: ScoringConfig;
  humanTtlDays: number;
};

/** Overrides that have not expired at `now` (active iff now < expiresAt). */
export function activeOverrides(overrides: OverridesConfig, now: string): OverridesConfig {
  const live = (expiresAt: string) => Date.parse(now) < Date.parse(expiresAt);
  const signals: OverridesConfig["signals"] = {};
  for (const [id, o] of Object.entries(overrides.signals) as Array<[keyof OverridesConfig["signals"], NonNullable<OverridesConfig["signals"][keyof OverridesConfig["signals"]]>]>) {
    if (live(o.expiresAt)) signals[id] = o;
  }
  return { signals, verdict: overrides.verdict && live(overrides.verdict.expiresAt) ? overrides.verdict : null };
}

/** Every FOMC date and release date, tiered by config, soonest first. */
export function calendarEvents(
  events: EventsConfig,
  releases: BoardInput["releases"],
  scoring: ScoringConfig,
): CalendarEvent[] {
  const of = (id: EventId, dates: readonly string[]): CalendarEvent[] =>
    dates.map((at) => ({ id, at, tier: scoring.events[id].tier }));
  return [...of("fomc", events.fomc), ...of("cpi", releases.cpi), ...of("jobs", releases.jobs)].sort(
    (a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id),
  );
}

function overrideReceipt(o: { setAt: string; expiresAt: string; note?: string } | undefined): Override | null {
  if (!o) return null;
  return o.note === undefined ? { setAt: o.setAt, expiresAt: o.expiresAt } : { setAt: o.setAt, expiresAt: o.expiresAt, note: o.note };
}

export function buildBoard(input: BoardInput, history: History, cfg: EngineConfig): Latest {
  const { now } = input;
  const sc = cfg.scoring;
  const closed = cfg.holidays.closed;
  const active = activeOverrides(cfg.overrides, now);
  const calendar = calendarEvents(cfg.events, input.releases, sc);
  const boardDate = nyDate(now);
  const nextOccurrence = (id: EventId): CalendarEvent | undefined =>
    calendar.find((e) => e.id === id && Date.parse(e.at) >= Date.parse(now));

  const build = (config: SignalConfig): BoardSignal => {
    const { id } = config;
    const scoringKind = config.scoring.kind;
    const override = overrideReceipt(active.signals[id]);
    const overrideScore = active.signals[id]?.score;
    const pending = pendingEvents(config.affectedBy, calendar, now, sc.eventWindowHours).length > 0;
    const sourceUrl = config.source.url;

    if (config.scoring.kind === "event") {
      const next = nextOccurrence(config.scoring.event);
      const copy = sc.events[config.scoring.event];
      const inWindow = next !== undefined && copy.tier === 1 && isWithinEventWindow(next.at, now, sc.eventWindowHours);
      return {
        id, kind: "event", value: null,
        display: next ? formatEventDate(next.at, copy.showTime) : sc.noNextEvent,
        note: next ? copy.note.replaceAll("{month}", monthName(nyDate(next.at), -1)) : copy.note.replace(/\{month\}\s*/g, ""),
        score: null,
        status: statusFor({ score: null, pending: inWindow, improving: false }),
        stale: false, asOf: boardDate, spark: null,
        source: sourceUrl === undefined ? { kind: "calendar", name: config.source.name } : { kind: "calendar", name: config.source.name, url: sourceUrl },
        override: null,
        nextEventAt: next?.at ?? null,
      };
    }

    if (config.scoring.kind === "human") {
      const reading = input.human[id as "spy" | "aiTrade" | "hySpread"];
      const score = overrideScore ?? reading?.score ?? 0;
      if (!reading) {
        if (sourceUrl === undefined) {
          throw new Error(`${id}: never read by a human and config/signals.config.ts has no source.url to link; add one`);
        }
        return {
          id, kind: "scored", value: null, display: sc.human.missing, note: "", score,
          status: statusFor({ score, pending, improving: false }),
          stale: true, asOf: null, spark: null,
          source: { kind: "human", name: sc.human.sourceName, url: sourceUrl, readAt: null, expiresAt: null },
          override, nextEventAt: null,
        };
      }
      return {
        id, kind: "scored", value: null, display: reading.note, note: sc.human.trendNotes[reading.trend], score,
        status: statusFor({
          score, pending,
          improving: isImproving({ config, score, score20d: null, value: null, value20d: null, trend: reading.trend }),
        }),
        stale: isStaleHuman(reading.readAt, now, cfg.humanTtlDays),
        asOf: nyDate(reading.readAt), spark: null,
        source: { kind: "human", name: sc.human.sourceName, url: reading.link, readAt: reading.readAt, expiresAt: addDays(reading.readAt, cfg.humanTtlDays) },
        override, nextEventAt: null,
      };
    }

    // FRED-derived: bands, rules or context
    if (sourceUrl === undefined) throw new Error(`${id}: config/signals.config.ts has no source.url`);
    const source = { kind: "fred" as const, name: config.source.name, url: sourceUrl };
    const kind = scoringKind === "context" ? ("context" as const) : ("scored" as const);
    const reading: Reading | null = input.readings[id] ?? null;

    if (!reading) {
      const score = overrideScore ?? 0;
      return {
        id, kind, value: null, display: sc.missing.display, note: sc.missing.note, score,
        status: statusFor({ score, pending, improving: false }),
        stale: true, asOf: null, spark: null, source, override, nextEventAt: null,
      };
    }

    let natural = 0;
    let score20d: number | null = null;
    if (config.scoring.kind === "bands") {
      natural = scoreSignal(config, reading.inputs ?? { [config.scoring.input]: reading.value });
      score20d = reading.value20d === null ? null : scoreSignal(config, { [config.scoring.input]: reading.value20d });
    } else if (config.scoring.kind === "rules") {
      if (!reading.inputs) throw new Error(`${id}: a rules signal needs reading.inputs (${config.scoring.inputs.join(", ")})`);
      natural = scoreSignal(config, reading.inputs);
      score20d = reading.inputs20d ? scoreSignal(config, reading.inputs20d) : null;
    }
    const score = overrideScore ?? natural;
    const series = sc.monthly[id];
    const stale = series
      ? isStaleMonthly(reading.asOf, input.releases[series], now, closed, sc.staleTradingDays)
      : isStaleDaily(reading.asOf, now, closed, sc.staleTradingDays);
    return {
      id, kind, value: reading.value, display: reading.display, note: reading.note, score,
      status: statusFor({
        score, pending,
        improving: isImproving({ config, score, score20d, value: reading.value, value20d: reading.value20d }),
      }),
      stale, asOf: reading.asOf, spark: reading.spark.slice(-sc.sparkLength), source, override, nextEventAt: null,
    };
  };

  const signals = cfg.signals.map(build);
  const counted = cfg.signals
    .map((config, i) => ({ config, signal: signals[i] }))
    .filter((x) => x.signal.kind !== "event");

  const index = indexFromScores(counted.map((x) => ({ score: x.signal.score ?? 0, weightBp: x.config.weightBp })));
  const zone = zoneFor(index, cfg.zones);
  const trend = trend20d(history, index, now, closed, sc.lookbackTradingDays);
  const counts = countStatuses(counted.map((x) => x.signal.status));

  const windowEvents = calendar.filter(
    (e) =>
      e.tier === 1 &&
      isWithinEventWindow(e.at, now, sc.eventWindowHours) &&
      counted.some((x) => x.signal.status === "pending" && x.config.affectedBy.includes(e.id)),
  );

  const shown = new Set<EventId>();
  for (const c of cfg.signals) {
    c.affectedBy.forEach((id) => shown.add(id));
    if (c.scoring.kind === "event") shown.add(c.scoring.event);
  }
  const events: BoardEvent[] = [...shown]
    .map((id) => nextOccurrence(id))
    .filter((e): e is CalendarEvent => e !== undefined)
    .sort((a, b) => a.at.localeCompare(b.at))
    .map((e) => ({ id: e.id, name: sc.events[e.id].name, at: e.at, tier: e.tier }));

  const vOverride = active.verdict;
  return {
    asOf: now,
    nextRefresh: input.nextRefresh,
    index,
    delta1d: delta1d(history, index, now, closed),
    trend20d: trend,
    zone: zone.id,
    verdict: {
      quarter: nextQuarter(now),
      label: vOverride?.label ?? verdictFor({ index, counts, trend20d: trend }, sc.verdict),
      counts,
      reason: vOverride?.reason ?? reasonFor({ windowEvents, pendingCount: counts.pending }, sc),
      override: overrideReceipt(vOverride ?? undefined),
    },
    events,
    signals,
    lastFlip: lastFlip(history, signals.map((s) => ({ id: s.id, kind: s.kind, status: s.status })), now),
  };
}
