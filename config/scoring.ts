/**
 * Board-level tuning for the scoring engine (001): windows, verdict table, copy.
 * Per-signal bands, rules and weights stay in config/signals.config.ts.
 * Constitution principle 3: nothing here belongs in lib/.
 */
import type { ScoringConfig } from "@/lib/schema";

export const scoring = {
  eventWindowHours: 48,
  staleTradingDays: 2,
  lookbackTradingDays: 20,
  sparkLength: 5,
  monthly: { cpi: "cpi", jobs: "jobs" },
  events: {
    fomc: { name: "Fed decision", tier: 1, showTime: false, note: "Watch the 2027 outlook" },
    cpi: { name: "CPI", tier: 1, showTime: true, note: "{month} CPI" },
    jobs: { name: "Jobs report", tier: 1, showTime: true, note: "{month} jobs" },
  },
  verdict: {
    thresholds: {
      euphoriaIndex: 80,
      confirmBullish: 4,
      leanBullish: 3,
      moderateMargin: 1,
      bearBearish: 5,
      bearIndex: 20,
    },
    labels: {
      euphoria: "Euphoria: take profits",
      confirmed: "Bull confirmed",
      leaning: "Leaning bull, almost confirmed",
      moderate: "Leaning bull-moderate, not confirmed",
      bear: "Bear in charge: ladder armed",
      mixed: "Mixed: hold, small buys",
    },
    reason: {
      withEvents: "Confirms at {lean}–{confirm} bullish; {dates} can flip {n}.",
      noEvents: "Confirms at {lean}–{confirm} bullish; no big event in the next {hours}h.",
    },
  },
  numberWords: [
    "zero", "one", "two", "three", "four", "five", "six",
    "seven", "eight", "nine", "ten", "eleven", "twelve",
  ],
  human: {
    sourceName: "Read by a human",
    trendNotes: {
      toward: "Trend: toward bullish",
      flat: "Trend: flat",
      away: "Trend: away from bullish",
    },
    missing: "Waiting for a human reading",
  },
  missing: {
    display: "No data yet",
    note: "Source failed; showing nothing rather than guessing",
  },
  noNextEvent: "Date TBA",
} satisfies ScoringConfig;

/**
 * Engine tuning that the shared `ScoringConfig` schema has no field for yet (hub request filed).
 * Passed to `buildBoard` as `EngineConfig.tuning`.
 */
export const engineTuning = {
  /** A board up to this many trading days before the 20-day target still counts for trend20d. */
  trendToleranceTradingDays: 2,
  /** The events calendar must have been verified within this many days of the board date. */
  eventsVerifiedMaxAgeDays: 180,
  /**
   * First instant comparable with today's scoring: Monday 9:30 AM ET, the first trading open after the v2
   * weights reached main. Older history boards are ignored for lastFlip/delta1d/trend20d in live builds.
   * The v3 band and rule change (2026-12-31) kept this date: it rescores the boards since then instead
   * (scripts/rescore-history.ts), so they stay comparable.
   */
  scoringSince: "2026-12-14T14:30:00Z",
} as const;
