/**
 * Evidence board view model (spec 003). Pure: no React, no I/O, no clock.
 * The board's own timestamp is passed in wherever "now" is needed.
 */
import type { site } from "@/config/site";
import type { BoardSignal, Scoring, SignalConfig, Status } from "@/lib/schema";

export type EvidenceCopy = typeof site.evidence;

export const STATUS_ORDER: readonly Status[] = ["bullish", "improving", "pending", "bearish", "neutral"];

export const ORDER_MODES = ["weight", "trend"] as const;
export type OrderMode = (typeof ORDER_MODES)[number];

export type CardVariant = "data" | "human" | "event";

export type CardModel = {
  signal: BoardSignal;
  config: SignalConfig;
  variant: CardVariant;
  globalIndex: number;
  /** Position in weight order, in every mode: the mobile "first 4" rule keys off this, not the per-mode index. */
  weightRank: number;
  tiltDeg: number;
  weightLabel: string;
  /** Never read and not an event: the stamp says "not read yet" instead of the status word. */
  unread: boolean;
  asOfLabel: string | null; // null: never read
  countdown: string | null;
  readAtLabel: string | null;
  expiresLabel: string | null;
  threshold: number | null;
};

/** `unread: true` marks the trailing "Not read yet" group; its `status` is "neutral" only because the board says so. */
export type StatusGroup = { status: Status; unread?: boolean; heading: string; cards: CardModel[] };

/**
 * A never-read tile is left out of the index and the verdict counts, so it must not wear a NEUTRAL stamp.
 * Event tiles keep their own behaviour (a date or "Date TBA"), so they are never "unread" here.
 */
export function isUnread(signal: BoardSignal): boolean {
  return signal.kind !== "event" && signal.asOf === null;
}

export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_m, k: string) => {
    if (!(k in vars)) throw new Error(`Missing variable "${k}" for copy template: ${template}`);
    return String(vars[k]);
  });
}

export function configFor(id: string, configs: readonly SignalConfig[]): SignalConfig {
  const found = configs.find((c) => c.id === id);
  if (!found) throw new Error(`Signal ${id} is in the board but has no config entry`);
  return found;
}

/** FNV-1a 32-bit hash mapped to [-maxDeg, +maxDeg] in 0.5 degree steps. */
export function tiltFor(id: string, maxDeg: number): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  const steps = Math.floor((maxDeg * 2) / 0.5);
  return -maxDeg + (h % (steps + 1)) * 0.5;
}

export function weightLabel(signal: BoardSignal, config: SignalConfig, copy: EvidenceCopy): string {
  if (signal.kind === "event") return copy.eventWeight;
  if (signal.kind === "context") return copy.contextOnly;
  return fill(copy.weight, { pct: config.weightBp / 100 });
}

const DATE_UTC = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const DATE_ET = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });

/** "2026-12-07" -> "Dec 7". A calendar date has no zone, so UTC avoids shifting it. */
export function formatDate(isoDate: string): string {
  return DATE_UTC.format(new Date(`${isoDate}T00:00:00Z`));
}

/** A datetime -> "Dec 7" in the market's zone. */
export function formatDateTimeET(iso: string): string {
  return DATE_ET.format(new Date(iso));
}

export function formatCountdown(fromIso: string, toIso: string, copy: EvidenceCopy["countdown"]): string {
  const ms = Date.parse(toIso) - Date.parse(fromIso);
  if (ms < 0) return copy.past;
  if (ms === 0) return copy.now;
  const totalMin = Math.floor(ms / 60_000);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  if (days >= 1) {
    return fill(copy.days, { d: days, dayWord: days === 1 ? copy.day : copy.dayPlural, h: hours });
  }
  if (totalMin >= 60) return fill(copy.hours, { h: Math.floor(totalMin / 60) });
  if (totalMin >= 1) return fill(copy.minutes, { m: totalMin });
  return copy.now;
}

function nearest(candidates: number[], latest: number | null): number | null {
  if (candidates.length === 0) return null;
  if (latest === null) return candidates[0];
  return candidates.reduce((best, c) => (Math.abs(c - latest) < Math.abs(best - latest) ? c : best));
}

/**
 * The "bullish if" line for the sparkline, derived from the scoring config (never retyped).
 * Limits: `rules` look only at the first input and every numeric condition of a score >= 1 rule,
 * ignoring that an earlier rule could shadow a later one; `bands` take edges where the "bullish"
 * side (score >= 1) changes. The nearest edge to the latest value wins.
 */
export function bullThreshold(scoring: Scoring, latest: number | null): number | null {
  switch (scoring.kind) {
    case "bands": {
      const sorted = [...scoring.bands].sort((a, b) => (a.min ?? -Infinity) - (b.min ?? -Infinity));
      const edges: number[] = [];
      for (let i = 0; i < sorted.length - 1; i++) {
        const lo = sorted[i];
        const hi = sorted[i + 1];
        const edge = lo.max ?? hi.min;
        if (edge === undefined || !Number.isFinite(edge)) continue;
        if ((lo.score >= 1) !== (hi.score >= 1)) edges.push(edge);
      }
      return nearest(edges, latest);
    }
    case "rules": {
      const first = scoring.inputs[0];
      const values: number[] = [];
      for (const rule of scoring.rules) {
        if (rule.score < 1) continue;
        for (const c of rule.all) {
          if (c.input === first && c.value !== undefined && ["<", "<=", ">", ">="].includes(c.op)) values.push(c.value);
        }
      }
      return nearest(values, latest);
    }
    case "context":
      return nearest([...scoring.target], latest);
    case "human":
    case "event":
      return null;
    default: {
      const unreachable: never = scoring;
      return unreachable;
    }
  }
}

export function allStale(signals: readonly BoardSignal[]): boolean {
  return signals.length > 0 && signals.every((s) => s.stale || s.asOf === null);
}

type CardCtx = { copy: EvidenceCopy; boardAsOf: string };

/** One card view model; `globalIndex` is the position in whichever order the caller shows. */
function toCard(s: BoardSignal, config: SignalConfig, globalIndex: number, weightRank: number, ctx: CardCtx): CardModel {
  const { copy, boardAsOf } = ctx;
  const variant: CardVariant = s.kind === "event" ? "event" : s.source.kind === "human" ? "human" : "data";
  const last = s.spark && s.spark.length >= 2 ? s.spark[s.spark.length - 1] : null;
  return {
    signal: s,
    config,
    variant,
    globalIndex,
    weightRank,
    tiltDeg: tiltFor(s.id, copy.tiltMaxDeg),
    weightLabel: weightLabel(s, config, copy),
    unread: isUnread(s),
    asOfLabel: s.asOf ? formatDate(s.asOf) : null,
    countdown: variant === "event" && s.nextEventAt ? formatCountdown(boardAsOf, s.nextEventAt, copy.countdown) : null,
    readAtLabel: s.source.kind === "human" && s.source.readAt ? formatDateTimeET(s.source.readAt) : null,
    expiresLabel: s.source.kind === "human" && s.source.expiresAt ? formatDateTimeET(s.source.expiresAt) : null,
    threshold: last === null ? null : bullThreshold(config.scoring, last),
  };
}

/** Heavier first; equal weights keep config order. Takes signal ids so it sorts cards, rows or board signals. */
export function compareByWeight(configs: readonly SignalConfig[]): (a: string, b: string) => number {
  const find = (id: string) => configs.findIndex((c) => c.id === id);
  return (a, b) => {
    const ia = find(a);
    const ib = find(b);
    return configs[ib].weightBp - configs[ia].weightBp || ia - ib;
  };
}

/** Every signal as one flat run in weight order (spec 006, the default view). */
export function orderByWeight(
  signals: readonly BoardSignal[],
  configs: readonly SignalConfig[],
  ctx: CardCtx,
): CardModel[] {
  const cmp = compareByWeight(configs);
  return signals
    .map((s) => ({ s, config: configFor(s.id, configs) }))
    .sort((a, b) => cmp(a.s.id, b.s.id))
    .map(({ s, config }, i) => toCard(s, config, i, i, ctx));
}

export function groupSignals(
  signals: readonly BoardSignal[],
  configs: readonly SignalConfig[],
  ctx: { copy: EvidenceCopy; boardAsOf: string },
): StatusGroup[] {
  const { copy } = ctx;
  const order = (id: string) => configs.findIndex((c) => c.id === id);
  const byWeight = compareByWeight(configs);
  const rankOf = new Map([...signals].sort((a, b) => byWeight(a.id, b.id)).map((s, i) => [s.id, i]));
  const groups: StatusGroup[] = [];
  let globalIndex = 0;
  for (const status of STATUS_ORDER) {
    const members = signals
      .filter((s) => s.status === status && !isUnread(s))
      .map((s) => ({ s, config: configFor(s.id, configs) }))
      .sort((a, b) => order(a.s.id) - order(b.s.id));
    if (members.length === 0) continue;
    const cards = members.map(({ s, config }) => toCard(s, config, globalIndex++, rankOf.get(s.id)!, ctx));
    groups.push({
      status,
      heading: fill(copy.groupHeading, { status: copy.statusName[status], count: cards.length }),
      cards,
    });
  }
  const unread = signals
    .filter(isUnread)
    .map((s) => ({ s, config: configFor(s.id, configs) }))
    .sort((a, b) => order(a.s.id) - order(b.s.id));
  if (unread.length > 0) {
    const cards = unread.map(({ s, config }) => toCard(s, config, globalIndex++, rankOf.get(s.id)!, ctx));
    groups.push({
      status: "neutral",
      unread: true,
      heading: fill(copy.groupHeading, { status: copy.notReadYet, count: cards.length }),
      cards,
    });
  }
  return groups;
}
