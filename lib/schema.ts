/**
 * The shared data contract (hub-owned, docs/factory/collisions.md C2).
 * Producers: 001 scoring (fixture mode), 004 pipeline (live mode).
 * Consumers: 002 hero, 003 evidence, 005 share cards.
 * Change it only through a hub request in specs/00N-.../hub-requests.md.
 *
 * Shape follows PRD §7 `latest.json`, plus what specs 001/004 add:
 * `neutral` count, override dates, signal kind and source, human-read readings.
 */
import { z } from "zod";

// ---------- ids ----------

export const SCORED_IDS = [
  "fedPath",
  "cpi",
  "yield10",
  "breakeven10",
  "realYield",
  "brent",
  "spy",
  "aiTrade",
  "hySpread",
] as const;
export const CONTEXT_IDS = ["jobs"] as const;
export const EVENT_TILE_IDS = ["fomc", "cpiDate"] as const;
export const HUMAN_READ_IDS = ["spy", "aiTrade", "hySpread"] as const;

export const SignalId = z.enum([...SCORED_IDS, ...CONTEXT_IDS, ...EVENT_TILE_IDS]);
export type SignalId = z.infer<typeof SignalId>;

export const HumanReadId = z.enum(HUMAN_READ_IDS);
export type HumanReadId = z.infer<typeof HumanReadId>;

export const ZoneId = z.enum([
  "phone-face-down",
  "doomscrolling",
  "tabs-open",
  "limit-order",
  "posting-rockets",
]);
export type ZoneId = z.infer<typeof ZoneId>;

export const Status = z.enum(["bullish", "improving", "pending", "bearish", "neutral"]);
export type Status = z.infer<typeof Status>;

export const EventId = z.enum(["fomc", "cpi", "jobs"]);
export type EventId = z.infer<typeof EventId>;

// ---------- primitives ----------

const isoDateTime = z.iso.datetime({ offset: false }); // e.g. 2026-12-08T19:00:00Z
const isoDate = z.iso.date(); // e.g. 2026-12-07
const score = z.number().int().min(-2).max(2);
const httpsUrl = z.url({ protocol: /^https$/ });

export const Override = z
  .object({
    setAt: isoDate,
    expiresAt: isoDateTime,
    note: z.string().max(120).optional(),
  })
  .strict();
export type Override = z.infer<typeof Override>;

// ---------- latest.json ----------

export const Source = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("fred"), name: z.string(), url: httpsUrl }).strict(),
  z.object({ kind: z.literal("calendar"), name: z.string(), url: httpsUrl }).strict(), // required: every tile links its receipt (CR5, operator-approved)
  z
    .object({
      kind: z.literal("human"),
      name: z.string(), // e.g. "Read by a human"
      url: httpsUrl.nullable(), // the public chart it was read from; null only if never read (HR-3 declined, 2026-12-09)
      readAt: isoDateTime.nullable(), // null: never read yet (s1 HR-2)
      expiresAt: isoDateTime.nullable(),
    })
    .strict(),
]);
export type Source = z.infer<typeof Source>;

export const BoardSignal = z
  .object({
    id: SignalId,
    kind: z.enum(["scored", "context", "event"]),
    value: z.number().nullable(), // null for human-read and event tiles
    display: z.string(), // "5.03%", or the human note, or "Dec 9"
    note: z.string(),
    score: score.nullable(), // null for event tiles and for a signal never read (left out of the index); 0 for context
    status: Status,
    stale: z.boolean(),
    asOf: isoDate.nullable(), // observation date; read date for human-read; setAt for an active override; board date for event tiles; null only if never read
    spark: z.array(z.number()).max(20).nullable(), // null for human-read and event tiles
    source: Source,
    override: Override.nullable(),
    nextEventAt: isoDateTime.nullable(), // event tiles only
  })
  .strict();
export type BoardSignal = z.infer<typeof BoardSignal>;

export const Counts = z
  .object({
    bullish: z.number().int().min(0),
    improving: z.number().int().min(0),
    pending: z.number().int().min(0),
    bearish: z.number().int().min(0),
    neutral: z.number().int().min(0),
  })
  .strict();
export type Counts = z.infer<typeof Counts>;

export const BoardEvent = z
  .object({ id: EventId, name: z.string(), at: isoDateTime, tier: z.union([z.literal(1), z.literal(2)]) })
  .strict();
export type BoardEvent = z.infer<typeof BoardEvent>;

export const Latest = z
  .object({
    asOf: isoDateTime, // the schedule slot, not wall-clock time (spec 004)
    nextRefresh: isoDateTime,
    index: z.number().int().min(0).max(100),
    delta1d: z.number().int().nullable(),
    trend20d: z.number().int().nullable(),
    zone: ZoneId,
    verdict: z
      .object({
        quarter: z.string().regex(/^\d{4}Q[1-4]$/),
        label: z.string(),
        counts: Counts,
        reason: z.string(),
        override: Override.nullable(),
      })
      .strict(),
    events: z.array(BoardEvent),
    signals: z.array(BoardSignal),
    lastFlip: z
      .object({ signalId: SignalId, from: Status, to: Status, at: isoDate })
      .strict()
      .nullable(),
  })
  .strict();
export type Latest = z.infer<typeof Latest>;

// ---------- history.json (compact: never licensed values, spec 004 FR-005) ----------

export const HistoryEntry = z
  .object({
    asOf: isoDateTime,
    index: z.number().int().min(0).max(100),
    zone: ZoneId,
    counts: Counts,
    signals: z.array(z.object({ id: SignalId, score: score.nullable(), status: Status }).strict()),
  })
  .strict();
export const History = z.array(HistoryEntry);
export type History = z.infer<typeof History>;

// ---------- human.json (human-read signals, PRD §5, constitution principle 2) ----------

/** Figures copied from a licensed source are not allowed in notes (e.g. "3.1%", "4.25"). */
const COPIED_FIGURE = /\d+(\.\d+)?\s*%|\d+\.\d+/;

export const HumanReading = z
  .object({
    signal: HumanReadId,
    score,
    trend: z.enum(["toward", "flat", "away"]),
    note: z.string().min(3).max(120),
    link: httpsUrl,
    readAt: isoDateTime,
  })
  .strict()
  .refine((r) => r.signal !== "hySpread" || !COPIED_FIGURE.test(r.note), {
    message: "hySpread notes must describe the chart, not copy ICE figures",
    path: ["note"],
  });
export type HumanReading = z.infer<typeof HumanReading>;

export const HumanReadings = z
  .object({
    spy: HumanReading.nullable(),
    aiTrade: HumanReading.nullable(),
    hySpread: HumanReading.nullable(),
  })
  .strict()
  // Each slot holds a reading of its own signal (s1 review SF6, hub decision 2026-12-09).
  .superRefine((h, ctx) => {
    for (const [slot, r] of Object.entries(h)) {
      if (r && r.signal !== slot) {
        ctx.addIssue({ code: "custom", path: [slot, "signal"], message: `reading for ${r.signal} is in the ${slot} slot` });
      }
    }
  });
export type HumanReadings = z.infer<typeof HumanReadings>;

// ---------- config types (values live in config/, constitution principle 3) ----------

/** One interval of a band table. Edges state their inclusivity; together they cover −∞..+∞. */
export const Band = z
  .object({
    score,
    min: z.number().optional(),
    minInclusive: z.boolean().optional(),
    max: z.number().optional(),
    maxInclusive: z.boolean().optional(),
  })
  .strict();
export type Band = z.infer<typeof Band>;

export const Condition = z
  .object({
    input: z.string(),
    op: z.enum(["<", "<=", ">", ">=", "falling", "rising"]),
    value: z.number().optional(),
    prints: z.number().int().positive().optional(),
  })
  .strict();
export type Condition = z.infer<typeof Condition>;

export const Scoring = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("bands"), input: z.string(), bands: z.array(Band).min(1) }).strict(),
  z
    .object({
      kind: z.literal("rules"),
      inputs: z.array(z.string()).min(1),
      rules: z.array(z.object({ score, all: z.array(Condition) }).strict()).min(1), // last rule: catch-all {score: 0, all: []}
    })
    .strict(),
  z.object({ kind: z.literal("human") }).strict(), // scored by the owner (HumanReading)
  z.object({ kind: z.literal("context"), target: z.tuple([z.number(), z.number()]) }).strict(),
  z.object({ kind: z.literal("event"), event: EventId }).strict(),
]);
export type Scoring = z.infer<typeof Scoring>;

export const Avatar = z.enum(["highlighter", "improving", "manila", "zone-3", "zone-4", "paper"]);

/** Longest one-line checklist summary (spec 006). One source for the schema and the checklist model. */
export const SUMMARY_MAX = 80;

// Note: the .refine below wraps SignalConfig, so .shape/.extend/.pick are not available on it (deliberate; nothing uses them).
export const SignalConfig = z
  .object({
    id: SignalId,
    label: z.string(),
    post: z
      .object({
        name: z.string(), // invented parody type: never a real @handle or person
        initials: z.string().length(2),
        where: z.enum(["X", "Facebook"]),
        text: z.string(),
        avatar: Avatar,
      })
      .strict(),
    bullIf: z.string(),
    bearIf: z.string(),
    why: z.string(),
    watchFor: z.string(),
    summary: z.string().trim().min(1).max(SUMMARY_MAX).optional(), // one line for "The whole checklist" (spec 006); required unless an event tile
    weightBp: z.number().int().min(0).max(10000), // basis points; scored weights sum to 10000
    source: z.object({ name: z.string(), url: httpsUrl.optional() }).strict(),
    affectedBy: z.array(EventId), // owned by 001
    scoring: Scoring, // owned by 001
    improvingMinMove: z.number().nonnegative().nullable(), // owned by 001
  })
  .strict()
  .refine((c) => c.scoring.kind === "event" || c.summary !== undefined, {
    message: "Every scored and context signal needs a summary (spec 006)",
    path: ["summary"],
  });
export type SignalConfig = z.infer<typeof SignalConfig>;

export const ZoneConfig = z
  .object({
    id: ZoneId,
    min: z.number().int(),
    max: z.number().int(),
    name: z.string(),
    pose: z.string(),
    playbook: z.string(),
    color: z.enum(["zone-1", "zone-2", "zone-3", "zone-4", "zone-5"]),
  })
  .strict();
export type ZoneConfig = z.infer<typeof ZoneConfig>;

// ---- Engine input and config schemas (s1 HR-1, operator-approved 2026-12-09) ----

export const Reading = z.object({
  value: z.number(),
  value20d: z.number().nullable(),
  inputs: z.record(z.string(), z.number()).optional(),
  inputs20d: z.record(z.string(), z.number()).nullable().optional(),
  display: z.string(),
  note: z.string(),
  asOf: isoDate,
  spark: z.array(z.number()).max(20),
}).strict();
export type Reading = z.infer<typeof Reading>;

export const BoardInput = z.object({
  now: isoDateTime,
  nextRefresh: isoDateTime,
  readings: z.partialRecord(SignalId, Reading.nullable()),
  human: HumanReadings,
  releases: z.object({ cpi: z.array(isoDateTime), jobs: z.array(isoDateTime) }).strict(),
}).strict();
export type BoardInput = z.infer<typeof BoardInput>;

const OverrideFields = { setAt: isoDate, expiresAt: isoDateTime, note: z.string().max(120).optional() };
export const OverridesConfig = z.object({
  // An override is a value entered by hand in place of the source reading (operator decision 2026-12-09).
  // The engine scores it with the signal's normal bands or rules. Human-read signals take a new human reading instead.
  signals: z
    .partialRecord(
      SignalId,
      z
        .object({
          value: z.number(),
          inputs: z.record(z.string(), z.number()).optional(),
          display: z.string(),
          ...OverrideFields,
        })
        .strict(),
    )
    .refine((o) => !Object.keys(o).some((id) => (HumanReadId.options as readonly string[]).includes(id)), {
      message: "human-read signals take a new human reading, not an override",
    }),
  verdict: z.object({ label: z.string(), reason: z.string(), ...OverrideFields }).strict().nullable(),
}).strict();
export type OverridesConfig = z.infer<typeof OverridesConfig>;

export const EventsConfig = z.object({
  $comment: z.string().optional(),
  source: httpsUrl,
  verifiedAt: isoDate,
  fomc: z.array(isoDateTime),
  releaseTimeET: z.object({ cpi: z.string(), jobs: z.string() }).strict(),
}).strict();
export type EventsConfig = z.infer<typeof EventsConfig>;

export const HolidaysConfig = z.object({
  $comment: z.string().optional(),
  source: httpsUrl,
  expires: isoDate,
  closed: z.array(isoDate),
  earlyClose: z.array(isoDate),
}).strict();
export type HolidaysConfig = z.infer<typeof HolidaysConfig>;

const EventCopy = z.object({ name: z.string(), tier: z.union([z.literal(1), z.literal(2)]), showTime: z.boolean(), note: z.string() }).strict();
export const ScoringConfig = z.object({
  eventWindowHours: z.number().positive(),
  staleTradingDays: z.number().int().positive(),
  lookbackTradingDays: z.number().int().positive(),
  sparkLength: z.number().int().positive().max(20),
  monthly: z.partialRecord(SignalId, z.enum(["cpi", "jobs"])),
  events: z.object({ fomc: EventCopy, cpi: EventCopy, jobs: EventCopy }).strict(),
  verdict: z.object({
    thresholds: z.object({
      euphoriaIndex: z.number().int(), confirmBullish: z.number().int(), leanBullish: z.number().int(),
      moderateMargin: z.number().int(), bearBearish: z.number().int(), bearIndex: z.number().int(),
    }).strict(),
    labels: z.object({
      euphoria: z.string(), confirmed: z.string(), leaning: z.string(),
      moderate: z.string(), bear: z.string(), mixed: z.string(),
    }).strict(),
    reason: z.object({ withEvents: z.string(), noEvents: z.string() }).strict(),
  }).strict(),
  numberWords: z.array(z.string()).min(13),
  human: z.object({
    sourceName: z.string(),
    trendNotes: z.object({ toward: z.string(), flat: z.string(), away: z.string() }).strict(),
    missing: z.string(),
  }).strict(),
  missing: z.object({ display: z.string(), note: z.string() }).strict(),
  noNextEvent: z.string(),
}).strict();
export type ScoringConfig = z.infer<typeof ScoringConfig>;
