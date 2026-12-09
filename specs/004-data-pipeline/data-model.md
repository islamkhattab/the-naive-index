# Data Model: Data Pipeline (004)

Shared shapes (`Latest`, `History`, `HistoryEntry`, `HumanReadings`, `HumanReading`, `Reading`,
`BoardInput`, `OverridesConfig`) come from the hub-owned `lib/schema.ts` and are **not changed**.
The shapes below are local to s4. Their zod schemas live in the module named in each heading.

## RawSeries (`scripts/fetch.ts`)
| Field | Type | Notes |
|---|---|---|
| `id` | FRED series id (`DGS2` … `PAYEMS`) or `release:cpi` / `release:jobs` | |
| `status` | `"ok" \| "failed"` | |
| `observations` | `{ date: YYYY-MM-DD, value: number }[]` | Ascending. `"."` is skipped. Each value passes the series `range` |
| `error` | `string?` | Redacted (no `api_key`). Set only when the status is `failed` |

A body that fails the FRED response schema, or has 0 valid observations, gives `failed`.

## Reading (engine input, `lib/schema.ts`)
This is 001's `Reading`. s4 fills each field as follows:

| Signal | value | value20d | inputs / inputs20d | asOf | spark (≤ 5) |
|---|---|---|---|---|---|
| fedPath | hikes = (DGS2 − DFEDTARU)/0.25, 1 dp | hikes at the date 20 trading days earlier | — | DGS2 date | hikes at −20…0 step 5 |
| cpi | yoy of the latest print, 1 dp | yoyPrev | `{yoy, yoyPrev, yoyPrev2}`; the same triple one print back | observation month | last 5 yoy |
| yield10 / breakeven10 / realYield / brent | latest value | value 20 trading days earlier | — | obs date | −20…0 step 5 |
| jobs | 3-mo avg MoM change (k), integer | previous avg3 | — | obs month | last 5 avg3 |

`display` and `note` come from the `config/pipeline.ts` templates.

## ReadingsCache (`data/readings.json`, `scripts/readings/store.ts`)
`z.partialRecord(SignalId, Reading)`. It holds the last good reading per FRED signal and is
rewritten every run. A fallback signal keeps its previous entry unchanged, original `asOf` included.

## ReleasesCache (`data/releases.json`)
`BoardInput.shape.releases`, that is `{ cpi: isoDateTime[], jobs: isoDateTime[] }`, ascending. The
last successful release-date fetch.

## HumanInput (`scripts/readings/human-input.ts`)
Raw env strings `HUMAN_SIGNAL`, `HUMAN_SCORE`, `HUMAN_TREND`, `HUMAN_NOTE` and `HUMAN_LINK`.

`toHumanReading(env, now)`:
- returns `null` when the signal is `none` or empty;
- otherwise returns `HumanReading.parse({ signal, score: Number(score), trend, note, link, readAt: now })`.

A ZodError means exit 1 and nothing written.

## Slot (`scripts/schedule.ts`)
- `slotsOn(nyDate, cfg, closed)`: the UTC ISO instants for the configured ET times. It returns `[]`
  on non-trading days.
- `slotOf(now)`: the latest slot ≤ now, looking back across days.
- `shouldRun(now, lastSlot)`: returns `{ run: true, slot }` or `{ run: false, reason }`.
- `nextSlot(now)`: the first slot > now. It becomes the board's `nextRefresh`.
- `etToUtc(date, "HH:MM")`: converts an ET wall time to a UTC instant with DST. Also used for release
  times.

## HistoryUpsert (`store.ts`)
`upsertHistory(history, entry, keyOf)`:
- it replaces the entry whose `keyOf(asOf)` equals `keyOf(entry.asOf)`;
- otherwise it appends.

Live mode keys by the exact `asOf`. A scheduled run's `asOf` is its slot, so the result is one entry per
slot; a manual run between slots adds its own entry and never overwrites the previous slot's. Entries are built with 001's `toHistoryEntry` (scores and statuses only, never
values or spark). The output is sorted by `asOf`.

## RunRecord (`run-record.ts`)
`{ startedAt, endedAt, mode: "scheduled"|"manual", slot|null, outcome: "ok"|"partial"|"skipped"|"fatal", sources: {id,status,error?}[], fallback: SignalId[], staleSignals: SignalId[], human: HumanReadId|null, reason?, error? }`.
`reason` is set on a skipped run (the gate's reason); `error` on a fatal run, scrubbed of the key. A fatal
record keeps the per-source results already known.

It goes to stdout and `$GITHUB_STEP_SUMMARY`, and it is never committed.

## State transitions per run
```
start ─ secrets? ─no→ FATAL(1)
  └ gate (scheduled) ─no slot→ SKIPPED(10)
  └ human input invalid → FATAL(1)
  └ fetch all (parallel) → compute (fallback per failed signal)
  └ buildBoard(mode live) throws / Latest.parse fails → FATAL(1), nothing written
  └ write latest, history(upsert), human?, readings, releases
      └ any source failed → PARTIAL(3) else OK(0)
```

## File writes (stable bytes)
Every file is written as `JSON.stringify(x, null, 2) + "\n"`, with keys in schema order and arrays
sorted (history by `asOf`, releases ascending). Same inputs give byte-identical files (US1-AS4).
Writes happen only after every output has been validated, and go to a temp file followed by a
rename.
