# Hub requests: 001 scoring engine (s1)

The hub applies each entry on `mvp` and marks it **Done (sha)**; s1 then rebases.

## HR-1: engine input and config schemas in `lib/schema.ts` (blocking for Phase 5+)

**Why**: the readings input is a contract between 004 (producer) and 001 (consumer), and the
constitution requires zod schemas for every config file (C2). Today `lib/schema.ts` has neither.

**Change** (append to `lib/schema.ts`; names are what s1's tasks import):

```ts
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
  signals: z.partialRecord(SignalId, z.object({ score, ...OverrideFields }).strict()),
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
```

**Impact**: additive; no consumer changes. 004 imports `Reading`/`BoardInput`.

## HR-2: honest empty state for never-read signals in `lib/schema.ts` (non-blocking for the golden test; blocking for 004's first live run)

**Why**: `data/human.json` on `mvp` is all null, and a FRED series can fail on the very first run.
The spec edge case says such a signal scores 0 and is stale, but the schema forces an `asOf` date
and a human `readAt`/`expiresAt`, so the engine would have to invent dates (principle 2).

**Change**:
- `BoardSignal.asOf`: `isoDate.nullable()` (null only when there has never been a reading).
- `Source` human variant: `readAt: isoDateTime.nullable()`, `expiresAt: isoDateTime.nullable()`.

**Impact**: 003 renders a null `asOf` / `readAt` as "not read yet" with the stale treatment
(003 spec already has the stale state). The Dec 8 fixture is unchanged.

## HR-3: default chart links for human-read signals in `config/signals.config.ts` (with HR-2)

**Why**: a never-read human signal still needs a chart link for its receipt. Copy and source live
in the hub-owned part of `signals.config.ts` (C4).

**Change**: set `source.url` on `spy` (`https://www.google.com/finance/quote/SPY:NYSEARCA`),
`aiTrade` (`https://www.google.com/finance/quote/SMH:NASDAQ`) and `hySpread`
(`https://fred.stlouisfed.org/series/BAMLH0A0HYM2`), the links the I0 fixture already uses.

**Optional, same file area**: PRD §7 and `data/latest.json` place `lastFlip.at` on 2026-12-05, a
Saturday, which a weekday cron cannot produce. If the hub wants a realistic fixture, change it to
`2026-12-04` in `data/latest.json` (and the PRD example via the operator). s1's fixture history
follows whichever date `data/latest.json` holds; no engine change either way.

## HR-4: register `config/scoring.ts` to s1 in `docs/factory/collisions.md` §2

**Why**: the verdict thresholds and labels, reason copy, event copy and staleness windows must be
config (principle 3) and do not belong in per-signal `signals.config.ts`. The new file is s1-owned.

**Change**: add `config/scoring.ts` to the s1 row of §2.

## HR-5: align spec 001 wording with the contract (operator-approved spec; hub decides)

**Why**: two plan decisions differ from the spec's literal wording (plan.md Complexity Tracking):
1. FR-007 / the 2026-12-09 clarification derive `spark` from history; the contract (`HistoryEntry`
   has no values, 004 FR-005) and the I0 fixture make it the reading's last 5 observations.
2. The clarification says each signal config names `improvingInput` and `bullLine`; the plan
   derives them from the bands/rules (research R3).

**Change**: amend `specs/001-scoring-engine/spec.md` FR-007 to "derive `delta1d`, `trend20d` and
`lastFlip` from history; `spark` is the reading's last 5 observations", and the clarification to
"the bull line is the score ≥ +1 region of the signal's bands or rules". Or reject, in which case
s1 needs HR-1 to add `value` to `HistoryEntry.signals` and explicit config fields, and the I0
fixture sparks change.

---

## Hub decisions (2026-12-09)

- **HR-1: not approved yet.** The operator did not approve the additions to `lib/schema.ts`. Waiting on the operator; see the board.
- **HR-2: applied** on `mvp` as `aba27ae` (operator-approved): `BoardSignal.asOf` and the human `readAt`/`expiresAt` are nullable.
- **HR-3: declined** by the operator. A never-read human signal has no default chart link; it renders "not read yet" with the stale treatment.
- **HR-4: applied** on `mvp` as `3776a4c`. The fixture `lastFlip.at` moved to 2026-12-04 (a Friday) in the same commit.
- **HR-5: approved and applied** in `aba27ae`: FR-007 and the bull-line clarification are amended.
