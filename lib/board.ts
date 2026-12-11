/**
 * buildBoard: readings, human readings, history, config and a clock in; the PRD §7 board out (001).
 * Pure: no I/O, no clock. Config is passed in, never imported. Key order follows the `Latest` schema so
 * `JSON.stringify` is stable (SC-005).
 */
import {
  addDays,
  calendarDaysBetween,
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

/**
 * The one definition of "unread": a never-read tile is left out of the index and the verdict counts, so no view
 * may stamp it NEUTRAL. Event tiles keep their own behaviour (a date or "Date TBA"), so they are never unread.
 */
export function isUnread(signal: Pick<BoardSignal, "kind" | "asOf">): boolean {
  return signal.kind !== "event" && signal.asOf === null;
}

/** Tuning that has no home in the shared `ScoringConfig` schema yet; values live in config/scoring.ts. */
export type EngineTuning = {
  /** How many trading days before the 20-day target a saved board may be and still count for trend20d. */
  trendToleranceTradingDays: number;
  /** Events calendar is expired when `verifiedAt` is more than this many days before the board date. */
  eventsVerifiedMaxAgeDays: number;
  /**
   * Boards saved before this instant were scored under older weights and bands. Live builds leave them out of
   * lastFlip, delta1d and trend20d, so a scoring change never shows up as market movement. Fixture builds replay
   * their own frozen history and ignore it.
   */
  scoringSince: string;
};

export type EngineConfig = {
  signals: readonly SignalConfig[];
  zones: readonly ZoneConfig[];
  holidays: HolidaysConfig;
  events: EventsConfig;
  overrides: OverridesConfig;
  scoring: ScoringConfig;
  humanTtlDays: number;
  /** Tile text for a signal that has never been read (`site.evidence.notReadYet`). */
  notReadYet: string;
  tuning: EngineTuning;
  /** `live` throws on an expired holiday or events calendar; `fixture` replays a frozen day and does not. */
  mode: "live" | "fixture";
};

/** Problems with the calendars at `now`: the holiday list expired, or the events list was verified too long ago. */
export function calendarProblems(cfg: Pick<EngineConfig, "holidays" | "events" | "tuning">, now: string): string[] {
  const today = nyDate(now);
  const problems: string[] = [];
  if (today > cfg.holidays.expires) {
    problems.push(`config/holidays.json expired on ${cfg.holidays.expires}; extend the list (source: ${cfg.holidays.source})`);
  }
  const age = calendarDaysBetween(cfg.events.verifiedAt, today);
  if (age > cfg.tuning.eventsVerifiedMaxAgeDays) {
    problems.push(
      `config/events.*.json was last verified ${cfg.events.verifiedAt}, ${age} days ago (limit ${cfg.tuning.eventsVerifiedMaxAgeDays}); re-verify (source: ${cfg.events.source})`,
    );
  }
  return problems;
}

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

type ActiveOverride = NonNullable<OverridesConfig["signals"][keyof OverridesConfig["signals"]]>;

/** The inputs a bands or rules signal is scored from. A bands signal's scored input must equal `value` (SF7). */
function scoringInputs(config: SignalConfig, current: { value: number; inputs?: Record<string, number> }): Record<string, number> {
  const s = config.scoring;
  if (s.kind === "bands") {
    const scored = current.inputs?.[s.input];
    if (scored !== undefined && scored !== current.value) {
      throw new Error(`${config.id}: scored input "${s.input}" is ${scored} but value is ${current.value}`);
    }
    return current.inputs ?? { [s.input]: current.value };
  }
  if (!current.inputs) throw new Error(`${config.id}: a rules signal needs inputs (${s.kind === "rules" ? s.inputs.join(", ") : ""})`);
  return current.inputs;
}

function urlOf(config: SignalConfig): string {
  if (config.source.url === undefined) throw new Error(`${config.id}: config/signals.config.ts has no source.url`);
  return config.source.url;
}

export function buildBoard(input: BoardInput, fullHistory: History, cfg: EngineConfig): Latest {
  const history = cfg.mode === "live" ? fullHistory.filter((e) => e.asOf >= cfg.tuning.scoringSince) : fullHistory;
  const { now } = input;
  const sc = cfg.scoring;
  const closed = cfg.holidays.closed;
  if (cfg.mode === "live") {
    const problems = calendarProblems(cfg, now);
    if (problems.length > 0) throw new Error(problems.join("\n"));
  }
  const active = activeOverrides(cfg.overrides, now);
  const calendar = calendarEvents(cfg.events, input.releases, sc);
  const boardDate = nyDate(now);
  const nextOccurrence = (id: EventId): CalendarEvent | undefined =>
    calendar.find((e) => e.id === id && Date.parse(e.at) >= Date.parse(now));

  const build = (config: SignalConfig): BoardSignal => {
    const { id } = config;
    const scoringKind = config.scoring.kind;
    const pending = pendingEvents(config.affectedBy, calendar, now, sc.eventWindowHours).length > 0;
    if (config.scoring.kind === "event") {
      const sourceUrl = urlOf(config);
      const next = nextOccurrence(config.scoring.event);
      const copy = sc.events[config.scoring.event];
      const inWindow = next !== undefined && copy.tier === 1 && isWithinEventWindow(next.at, now, sc.eventWindowHours);
      return {
        id, kind: "event", value: null,
        display: next ? formatEventDate(next.at, copy.showTime) : sc.noNextEvent,
        note: next ? copy.note.replaceAll("{month}", monthName(nyDate(next.at), -1)) : copy.note.replace(/\{month\}\s*/g, ""),
        score: null,
        status: statusFor({ score: null, pending: inWindow, improving: false }),
        stale: next === undefined, asOf: boardDate, spark: null,
        source: { kind: "calendar", name: config.source.name, url: sourceUrl },
        override: null,
        nextEventAt: next?.at ?? null,
      };
    }

    if (config.scoring.kind === "human") {
      const reading = input.human[id as "spy" | "aiTrade" | "hySpread"];
      if (!reading) {
        return {
          id, kind: "scored", value: null, display: cfg.notReadYet, note: "", score: null,
          status: "neutral", stale: true, asOf: null, spark: null,
          source: { kind: "human", name: sc.human.sourceName, url: null, readAt: null, expiresAt: null },
          override: null, nextEventAt: null,
        };
      }
      if (Date.parse(reading.readAt) > Date.parse(now)) throw new Error(`${id}: readAt ${reading.readAt} is after now ${now}`);
      const score = reading.score;
      return {
        id, kind: "scored", value: null, display: reading.note, note: sc.human.trendNotes[reading.trend], score,
        status: statusFor({
          score, pending,
          improving: isImproving({ config, score, score20d: null, value: null, value20d: null, trend: reading.trend }),
        }),
        stale: isStaleHuman(reading.readAt, now, cfg.humanTtlDays),
        asOf: nyDate(reading.readAt), spark: null,
        source: { kind: "human", name: sc.human.sourceName, url: reading.link, readAt: reading.readAt, expiresAt: addDays(reading.readAt, cfg.humanTtlDays) },
        override: null, nextEventAt: null,
      };
    }

    // FRED-derived: bands, rules or context. An active override replaces the source reading (D2).
    const source = { kind: "fred" as const, name: config.source.name, url: urlOf(config) };
    const kind = scoringKind === "context" ? ("context" as const) : ("scored" as const);
    const reading: Reading | null = input.readings[id] ?? null;
    const ov: ActiveOverride | undefined = active.signals[id];
    if (reading && reading.asOf > boardDate) throw new Error(`${id}: asOf ${reading.asOf} is after the board date ${boardDate}`);
    if (ov && ov.setAt > boardDate) throw new Error(`${id}: override setAt ${ov.setAt} is after the board date ${boardDate}`);

    const current = ov ?? reading;
    if (!current) {
      return {
        id, kind, value: null, display: cfg.notReadYet, note: sc.missing.note, score: null,
        status: "neutral", stale: true, asOf: null, spark: null, source, override: null, nextEventAt: null,
      };
    }

    let natural = 0;
    let score20d: number | null = null;
    if (config.scoring.kind === "bands") {
      natural = scoreSignal(config, scoringInputs(config, current));
      score20d = !reading || reading.value20d === null ? null : scoreSignal(config, { [config.scoring.input]: reading.value20d });
    } else if (config.scoring.kind === "rules") {
      natural = scoreSignal(config, scoringInputs(config, current));
      score20d = reading?.inputs20d ? scoreSignal(config, reading.inputs20d) : null;
    }
    const series = sc.monthly[id];
    const stale = ov
      ? false
      : series
        ? isStaleMonthly(reading!.asOf, input.releases[series], now, closed, sc.staleTradingDays)
        : isStaleDaily(reading!.asOf, now, closed, sc.staleTradingDays);
    return {
      id, kind, value: current.value, display: current.display, note: reading?.note ?? "", score: natural,
      status: statusFor({
        score: natural, pending,
        improving: isImproving({ config, score: natural, score20d, value: current.value, value20d: reading?.value20d ?? null }),
      }),
      stale, asOf: ov ? ov.setAt : reading!.asOf,
      spark: reading ? reading.spark.slice(-sc.sparkLength) : null,
      source, override: overrideReceipt(ov), nextEventAt: null,
    };
  };

  const signals = cfg.signals.map(build);
  // Event tiles are never counted. A signal never read has score null and is left out too (D1).
  const counted = cfg.signals
    .map((config, i) => ({ config, signal: signals[i] }))
    .filter((x) => x.signal.kind !== "event" && x.signal.score !== null);

  const index = indexFromScores(counted.map((x) => ({ score: x.signal.score, weightBp: x.config.weightBp })));
  const zone = zoneFor(index, cfg.zones);
  const trend = trend20d(history, index, now, closed, sc.lookbackTradingDays, cfg.tuning.trendToleranceTradingDays);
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
    lastFlip: lastFlip(history, counted.map((x) => ({ id: x.signal.id, kind: x.signal.kind, status: x.signal.status })), now),
  };
}
