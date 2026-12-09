/**
 * Scores and the 0–100 index (PRD §6). Owned by 001 (s1-scoring).
 * Pure: no I/O, no clock, config passed in. Index math is integer basis points (research R1).
 */
import type { Band, Condition, SignalConfig, ZoneConfig } from "@/lib/schema";

export type Inputs = Record<string, number>;
export type Score = -2 | -1 | 0 | 1 | 2;
export type Interval = { min?: number; minInclusive?: boolean; max?: number; maxInclusive?: boolean };

function inBand(band: Band, x: number): boolean {
  if (band.min !== undefined && (band.minInclusive ? x < band.min : x <= band.min)) return false;
  if (band.max !== undefined && (band.maxInclusive ? x > band.max : x >= band.max)) return false;
  return true;
}

function need(inputs: Inputs, name: string, id: string): number {
  const v = inputs[name];
  if (typeof v !== "number" || Number.isNaN(v)) throw new Error(`${id}: missing input "${name}"`);
  return v;
}

function conditionHolds(c: Condition, order: readonly string[], inputs: Inputs, id: string): boolean {
  if (c.op === "falling" || c.op === "rising") {
    const prints = c.prints ?? 1;
    const at = order.indexOf(c.input);
    if (at < 0 || at + prints >= order.length) throw new Error(`${id}: cannot test ${c.op} ${prints} on "${c.input}"`);
    for (let i = at; i < at + prints; i++) {
      const now = need(inputs, order[i], id);
      const before = need(inputs, order[i + 1], id);
      if (c.op === "falling" ? !(now < before) : !(now > before)) return false;
    }
    return true;
  }
  const x = need(inputs, c.input, id);
  const v = c.value as number;
  switch (c.op) {
    case "<":
      return x < v;
    case "<=":
      return x <= v;
    case ">":
      return x > v;
    default:
      return x >= v;
  }
}

/** Scores a bands or rules signal. Human, context and event signals are not scored from inputs. */
export function scoreSignal(config: SignalConfig, inputs: Inputs): Score {
  const s = config.scoring;
  if (s.kind === "bands") {
    const x = need(inputs, s.input, config.id);
    const band = s.bands.find((b) => inBand(b, x));
    if (!band) throw new Error(`${config.id}: no band covers ${x}`);
    return band.score as Score;
  }
  if (s.kind === "rules") {
    const rule = s.rules.find((r) => r.all.every((c) => conditionHolds(c, s.inputs, inputs, config.id)));
    if (!rule) throw new Error(`${config.id}: no rule matched (missing catch-all)`);
    return rule.score as Score;
  }
  throw new Error(`${config.id}: ${s.kind} signals are not scored from inputs`);
}

function mergeIntervals(list: Interval[]): Interval[] {
  const sorted = [...list].sort((a, b) => (a.min ?? -Infinity) - (b.min ?? -Infinity));
  const out: Interval[] = [];
  for (const cur of sorted) {
    const last = out[out.length - 1];
    const touches =
      last !== undefined &&
      (last.max === undefined ||
        cur.min === undefined ||
        last.max > cur.min ||
        (last.max === cur.min && (last.maxInclusive || cur.minInclusive)));
    if (!touches) {
      out.push({ ...cur });
      continue;
    }
    if (last.min !== undefined && cur.min === last.min) last.minInclusive = Boolean(last.minInclusive || cur.minInclusive);
    if (cur.max === undefined) {
      delete last.max;
      delete last.maxInclusive;
    } else if (last.max !== undefined && cur.max > last.max) {
      last.max = cur.max;
      last.maxInclusive = cur.maxInclusive;
    } else if (last.max !== undefined && cur.max === last.max) {
      last.maxInclusive = Boolean(last.maxInclusive || cur.maxInclusive);
    }
  }
  return out;
}

function interval(band: Band): Interval {
  const out: Interval = {};
  if (band.min !== undefined) {
    out.min = band.min;
    out.minInclusive = band.minInclusive ?? false;
  }
  if (band.max !== undefined) {
    out.max = band.max;
    out.maxInclusive = band.maxInclusive ?? false;
  }
  return out;
}

/**
 * The region where the signal reads bullish (score ≥ +1), derived from its config (research R3).
 * bands: union of the score ≥ +1 bands. rules: the threshold of the +1 rule's condition on the first input.
 * context: its target range.
 */
export function bullRegion(config: SignalConfig): Interval[] {
  const s = config.scoring;
  if (s.kind === "bands") return mergeIntervals(s.bands.filter((b) => b.score >= 1).map(interval));
  if (s.kind === "context") return [{ min: s.target[0], minInclusive: true, max: s.target[1], maxInclusive: true }];
  if (s.kind === "rules") {
    const rule = s.rules.find((r) => r.score === 1) ?? s.rules.find((r) => r.score >= 1);
    const cond = rule?.all.find((c) => c.input === s.inputs[0] && ["<", "<=", ">", ">="].includes(c.op));
    if (!cond || cond.value === undefined) throw new Error(`${config.id}: no bull threshold in its +1 rule`);
    return cond.op === "<" || cond.op === "<="
      ? [{ max: cond.value, maxInclusive: cond.op === "<=" }]
      : [{ min: cond.value, minInclusive: cond.op === ">=" }];
  }
  throw new Error(`${config.id}: ${s.kind} signals have no bull region`);
}

/** 0 inside the bull region, otherwise the gap to its nearest edge. An edge point counts as inside, whether or not the band includes it. */
export function distanceToBull(config: SignalConfig, value: number): number {
  let best = Infinity;
  for (const r of bullRegion(config)) {
    const gap =
      r.min !== undefined && value < r.min ? r.min - value : r.max !== undefined && value > r.max ? value - r.max : 0;
    best = Math.min(best, gap);
  }
  return best;
}

/**
 * Index 0–100 from scores in −2…+2 and weights in basis points.
 * index = round-half-up((Σ score·w / Σ w + 2) / 4 × 100) over the items that have a score (D1, FR-003).
 * A `null` score is a signal never read: it is left out and the other weights are rescaled.
 * With every signal present Σ w is 10000 and this is the PRD formula. Integers only.
 * Throws when no item with weight has a score.
 */
export function indexFromScores(items: ReadonlyArray<{ score: number | null; weightBp: number }>): number {
  let sumBp = 0;
  let totalBp = 0;
  for (const i of items) {
    if (i.score === null) continue;
    sumBp += i.score * i.weightBp;
    totalBp += i.weightBp;
  }
  if (totalBp === 0) throw new Error("no scored signal has a value; cannot compute the index");
  const num = (sumBp + 2 * totalBp) * 100; // index = num / (4 · totalBp)
  const den = 4 * totalBp;
  return Math.min(100, Math.max(0, Math.floor((2 * num + den) / (2 * den))));
}

function checkBands(id: string, bands: readonly Band[]): string[] {
  const problems: string[] = [];
  const sorted = [...bands].sort((a, b) => (a.min ?? -Infinity) - (b.min ?? -Infinity));
  if (sorted[0].min !== undefined) problems.push(`${id}: bands gap below ${sorted[0].min} (lowest band must have no min)`);
  if (sorted[sorted.length - 1].max !== undefined) {
    problems.push(`${id}: bands gap above ${sorted[sorted.length - 1].max} (highest band must have no max)`);
  }
  for (let i = 0; i < sorted.length - 1; i++) {
    const lower = sorted[i];
    const upper = sorted[i + 1];
    if (lower.max === undefined || upper.min === undefined) {
      problems.push(`${id}: bands overlap (an open-ended band is followed by another)`);
    } else if (lower.max < upper.min) {
      problems.push(`${id}: bands gap between ${lower.max} and ${upper.min}`);
    } else if (lower.max > upper.min) {
      problems.push(`${id}: bands overlap between ${upper.min} and ${lower.max}`);
    } else if (lower.maxInclusive && upper.minInclusive) {
      problems.push(`${id}: bands overlap at ${lower.max} (both include it)`);
    } else if (!lower.maxInclusive && !upper.minInclusive) {
      problems.push(`${id}: bands gap at ${lower.max} (neither includes it)`);
    }
  }
  return problems;
}

/** Config sanity checks (FR-008). Returns the problems found; [] means valid. */
export function checkSignalsConfig(signals: readonly SignalConfig[]): string[] {
  const problems: string[] = [];
  const total = signals.reduce((sum, s) => sum + s.weightBp, 0);
  if (total !== 10000) problems.push(`weights sum to ${total} bp, expected 10000`);

  for (const s of signals) {
    const kind = s.scoring.kind;
    if ((kind === "context" || kind === "event") && s.weightBp !== 0) {
      problems.push(`${s.id}: ${kind} signals must have weight 0, found ${s.weightBp}`);
    }
    if (s.scoring.kind === "bands") problems.push(...checkBands(s.id, s.scoring.bands));
    if (s.scoring.kind === "rules") {
      const last = s.scoring.rules[s.scoring.rules.length - 1];
      if (last.all.length !== 0 || last.score !== 0) problems.push(`${s.id}: rules must end with a catch-all {score: 0, all: []}`);
    }
    const fields: Array<[string, string]> = [
      ["label", s.label], ["bullIf", s.bullIf], ["bearIf", s.bearIf], ["why", s.why],
      ["watchFor", s.watchFor], ["post.text", s.post.text],
    ];
    for (const [name, text] of fields) if (text.trim() === "") problems.push(`${s.id}: ${name} is empty`);
  }
  return problems;
}

export function zoneFor(index: number, zones: readonly ZoneConfig[]): ZoneConfig {
  const zone = zones.find((z) => index >= z.min && index <= z.max);
  if (!zone) throw new Error(`no zone covers index ${index}`);
  return zone;
}
