/**
 * The pure half of scripts/rescore-history.ts: re-scores cpi and breakeven10 on saved boards after a rule
 * change, from the raw inputs recorded at the time. Every other score and status is kept as recorded.
 * Anything missing or inconsistent throws; nothing is guessed.
 */
import type { History, Latest, Reading, SignalConfig, SignalId, ZoneConfig } from "@/lib/schema";
import { indexFromScores, scoreSignal, zoneFor } from "@/lib/score";
import { isImproving, statusFor } from "@/lib/status";
import { countStatuses } from "@/lib/verdict";

/** The signals whose rules changed in v3. */
export const RESCORED_IDS: readonly SignalId[] = ["cpi", "breakeven10"];

/** What one data-branch commit recorded: the board and the readings it was scored from. */
export type Snapshot = { latest: Latest; readings: Partial<Record<SignalId, Reading>> };
export type RescoreOptions = {
  signals: readonly SignalConfig[];
  zones: readonly ZoneConfig[];
  /** Entries before this instant are returned untouched (engineTuning.scoringSince). */
  since: string;
};
export type Change = { asOf: string; before: number; after: number };

type Entry = History[number];
type EntrySignal = Entry["signals"][number];

export function rescoreHistory(
  history: History,
  snapshotFor: (asOf: string) => Snapshot | null,
  opts: RescoreOptions,
): { history: History; changes: Change[] } {
  const configOf = (id: SignalId): SignalConfig => {
    const config = opts.signals.find((s) => s.id === id);
    if (!config) throw new Error(`${id}: not in config/signals.config.ts`);
    return config;
  };
  const indexOf = (rows: readonly EntrySignal[]) =>
    indexFromScores(rows.map((s) => ({ score: s.score, weightBp: configOf(s.id).weightBp })));

  const changes: Change[] = [];
  const out = history.map((entry) => {
    if (entry.asOf < opts.since) return entry;
    const fail = (what: string): never => {
      throw new Error(`${entry.asOf}: ${what}`);
    };
    const snapshot = snapshotFor(entry.asOf) ?? fail("no data commit has a latest.json with this asOf");
    // The recorded index must follow from the recorded scores, or a weight has changed since and a
    // recomputed index would mix two changes.
    if (indexOf(entry.signals) !== entry.index) fail(`index ${entry.index} does not follow from the recorded scores`);
    for (const id of RESCORED_IDS) if (!entry.signals.some((s) => s.id === id)) fail(`${id}: not in the history entry`);

    const signals = entry.signals.map((row): EntrySignal => {
      const recorded = snapshot.latest.signals.find((s) => s.id === row.id) ?? fail(`${row.id}: not in the recorded board`);
      if (!RESCORED_IDS.includes(row.id)) {
        if (recorded.score !== row.score || recorded.status !== row.status) {
          fail(`${row.id}: the recorded board does not match the history entry`);
        }
        return row;
      }
      if (row.score === null) return row; // never read: nothing to score
      if (recorded.override) fail(`${row.id}: scored from an override, whose inputs were not recorded`);
      const reading = snapshot.readings[row.id] ?? fail(`${row.id}: no recorded reading`);
      if (reading.value !== recorded.value || reading.asOf !== recorded.asOf) {
        fail(`${row.id}: the recorded reading does not match the recorded board`);
      }

      const config = configOf(row.id);
      let score: number;
      let score20d: number | null;
      if (config.scoring.kind === "bands") {
        const { input } = config.scoring;
        score = scoreSignal(config, { [input]: reading.value });
        score20d = reading.value20d === null ? null : scoreSignal(config, { [input]: reading.value20d });
      } else {
        const inputs = reading.inputs ?? fail(`${row.id}: no recorded inputs`);
        // Checked up front: a rule that stops early would never notice a missing print.
        const names = config.scoring.kind === "rules" ? config.scoring.inputs : [];
        for (const name of names) if (inputs[name] === undefined) fail(`${row.id}: no recorded input "${name}"`);
        score = scoreSignal(config, inputs);
        score20d = reading.inputs20d ? scoreSignal(config, reading.inputs20d) : null;
      }
      const status = statusFor({
        score,
        pending: recorded.status === "pending", // the calendar did not change with the rules
        improving: isImproving({ config, score, score20d, value: reading.value, value20d: reading.value20d }),
      });
      return { ...row, score, status };
    });

    const index = indexOf(signals);
    changes.push({ asOf: entry.asOf, before: entry.index, after: index });
    return {
      ...entry,
      index,
      zone: zoneFor(index, opts.zones).id,
      counts: countStatuses(signals.filter((s) => s.score !== null).map((s) => s.status)),
      signals,
    };
  });
  return { history: out, changes };
}
